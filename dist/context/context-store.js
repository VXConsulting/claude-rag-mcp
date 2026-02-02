/**
 * Context Store - Dev Infrastructure
 *
 * Persistence layer for global context entries.
 * Supports in-memory and ChromaDB backends.
 */
import { cosineSimilarity } from './embedding-provider.js';
import { ChromaClient } from 'chromadb';
/**
 * In-memory context store for testing and simple use cases.
 * Does not persist across restarts.
 * Supports LRU eviction when maxEntries is set.
 */
export class MemoryContextStore {
    name = 'memory';
    entries = new Map();
    initialized = false;
    maxEntries;
    constructor(options) {
        this.maxEntries = options?.maxEntries ?? 0;
    }
    async initialize() {
        this.initialized = true;
    }
    async add(entries) {
        this.ensureInitialized();
        for (const entry of entries) {
            this.entries.set(entry.id, { ...entry });
        }
        // Evict oldest entries if over limit
        if (this.maxEntries > 0) {
            this.evictIfNeeded();
        }
    }
    /**
     * Evict least recently accessed entries if over maxEntries limit
     */
    evictIfNeeded() {
        if (this.entries.size <= this.maxEntries) {
            return;
        }
        // Get all entry IDs sorted by lastAccessedAt (oldest first)
        // Entries without lastAccessedAt use createdAt as fallback
        const idsToEvict = Array.from(this.entries.values())
            .sort((a, b) => {
            const timeA = (a.lastAccessedAt ?? a.createdAt).getTime();
            const timeB = (b.lastAccessedAt ?? b.createdAt).getTime();
            return timeA - timeB;
        })
            .slice(0, this.entries.size - this.maxEntries)
            .map(entry => entry.id);
        // Remove oldest entries
        for (const id of idsToEvict) {
            this.entries.delete(id);
        }
    }
    async query(options) {
        this.ensureInitialized();
        let results = [];
        for (const entry of this.entries.values()) {
            // Filter by type if specified
            if (options.types && options.types.length > 0) {
                if (!options.types.includes(entry.type)) {
                    continue;
                }
            }
            // Calculate similarity if embedding provided
            let similarity;
            if (options.embedding && entry.embedding) {
                similarity = cosineSimilarity(options.embedding, entry.embedding);
                // Skip if below minimum similarity
                if (options.minSimilarity !== undefined && similarity < options.minSimilarity) {
                    continue;
                }
            }
            results.push({ entry, similarity });
        }
        // Sort by similarity (descending) if available
        if (options.embedding) {
            results.sort((a, b) => (b.similarity ?? 0) - (a.similarity ?? 0));
        }
        else {
            // Sort by createdAt (most recent first) if no embedding
            results.sort((a, b) => b.entry.createdAt.getTime() - a.entry.createdAt.getTime());
        }
        // Apply limit
        if (options.limit !== undefined && options.limit > 0) {
            results = results.slice(0, options.limit);
        }
        return results;
    }
    async get(id) {
        this.ensureInitialized();
        return this.entries.get(id);
    }
    async touch(id) {
        this.ensureInitialized();
        const entry = this.entries.get(id);
        if (entry) {
            entry.lastAccessedAt = new Date();
        }
    }
    async delete(ids) {
        this.ensureInitialized();
        for (const id of ids) {
            this.entries.delete(id);
        }
    }
    async prune(olderThan) {
        this.ensureInitialized();
        const threshold = olderThan.getTime();
        let deleted = 0;
        for (const [id, entry] of this.entries) {
            if (entry.createdAt.getTime() < threshold) {
                this.entries.delete(id);
                deleted++;
            }
        }
        return deleted;
    }
    async count() {
        this.ensureInitialized();
        return this.entries.size;
    }
    async isAvailable() {
        return true;
    }
    async close() {
        this.entries.clear();
        this.initialized = false;
    }
    ensureInitialized() {
        if (!this.initialized) {
            throw new Error('MemoryContextStore not initialized. Call initialize() first.');
        }
    }
    /**
     * Get all entries (for testing)
     */
    getAll() {
        return Array.from(this.entries.values());
    }
}
/**
 * ChromaDB context store for persistent vector storage.
 * Requires ChromaDB server to be running.
 */
export class ChromaDBContextStore {
    name = 'chromadb';
    persistDir;
    collectionName;
    host;
    port;
    client = null;
    collection = null;
    initialized = false;
    constructor(config) {
        this.persistDir = config.persistDir;
        this.collectionName = config.collectionName ?? 'dev-factory-context';
        this.host = config.host ?? 'localhost';
        this.port = config.port ?? 8000;
    }
    async initialize() {
        try {
            this.client = new ChromaClient({
                host: this.host,
                port: this.port,
            });
            // Verify connection
            await this.client.heartbeat();
            // Get or create collection (no embedding function - we provide our own embeddings)
            this.collection = await this.client.getOrCreateCollection({
                name: this.collectionName,
                metadata: {
                    description: 'Dev Factory global context store',
                    'hnsw:space': 'cosine',
                },
            });
            this.initialized = true;
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            throw new Error(`Failed to connect to ChromaDB at ${this.host}:${this.port}: ${message}. ` +
                'Ensure ChromaDB server is running (docker run -p 8000:8000 chromadb/chroma)');
        }
    }
    async add(entries) {
        this.ensureInitialized();
        if (entries.length === 0)
            return;
        const ids = [];
        const embeddings = [];
        const metadatas = [];
        const documents = [];
        for (const entry of entries) {
            if (!entry.embedding) {
                throw new Error(`Entry ${entry.id} has no embedding. Generate embeddings before adding to ChromaDB.`);
            }
            ids.push(entry.id);
            embeddings.push(entry.embedding);
            documents.push(entry.content);
            metadatas.push({
                type: entry.type,
                content: entry.content,
                intents: JSON.stringify(entry.relevance.intents),
                filePatterns: JSON.stringify(entry.relevance.filePatterns),
                taskId: entry.source.taskId ?? null,
                phase: entry.source.phase ?? null,
                sourceTimestamp: entry.source.timestamp.toISOString(),
                createdAt: entry.createdAt.toISOString(),
                lastAccessedAt: entry.lastAccessedAt?.toISOString() ?? null,
            });
        }
        await this.collection.upsert({
            ids,
            embeddings,
            metadatas,
            documents,
        });
    }
    async query(options) {
        this.ensureInitialized();
        const nResults = options.limit ?? 10;
        // Build where clause for type filtering
        let where;
        if (options.types && options.types.length > 0) {
            if (options.types.length === 1) {
                where = { type: { $eq: options.types[0] } };
            }
            else {
                where = { type: { $in: options.types } };
            }
        }
        // Query with embedding similarity
        if (options.embedding) {
            const results = await this.collection.query({
                queryEmbeddings: [options.embedding],
                nResults,
                where,
                include: ['metadatas', 'documents', 'embeddings', 'distances'],
            });
            return this.parseQueryResults(results, options.minSimilarity);
        }
        // Query without embedding (just filter by type)
        const results = await this.collection.get({
            where,
            limit: nResults,
            include: ['metadatas', 'documents', 'embeddings'],
        });
        return this.parseGetResults(results);
    }
    async get(id) {
        this.ensureInitialized();
        const results = await this.collection.get({
            ids: [id],
            include: ['metadatas', 'documents', 'embeddings'],
        });
        if (results.ids.length === 0) {
            return undefined;
        }
        const parsed = this.parseGetResults(results);
        return parsed[0]?.entry;
    }
    async touch(id) {
        this.ensureInitialized();
        // Get existing entry
        const results = await this.collection.get({
            ids: [id],
            include: ['metadatas', 'embeddings', 'documents'],
        });
        if (results.ids.length === 0)
            return;
        const metadata = results.metadatas[0];
        if (!metadata)
            return;
        // Update lastAccessedAt
        await this.collection.upsert({
            ids: [id],
            embeddings: results.embeddings[0] ? [results.embeddings[0]] : undefined,
            documents: results.documents[0] ? [results.documents[0]] : undefined,
            metadatas: [{
                    ...metadata,
                    lastAccessedAt: new Date().toISOString(),
                }],
        });
    }
    async delete(ids) {
        this.ensureInitialized();
        if (ids.length === 0)
            return;
        await this.collection.delete({ ids });
    }
    async prune(olderThan) {
        this.ensureInitialized();
        // Get all entries
        const results = await this.collection.get({
            include: ['metadatas'],
        });
        const idsToDelete = [];
        const threshold = olderThan.getTime();
        for (let i = 0; i < results.ids.length; i++) {
            const metadata = results.metadatas[i];
            if (metadata?.createdAt) {
                const createdAt = new Date(metadata.createdAt).getTime();
                if (createdAt < threshold) {
                    idsToDelete.push(results.ids[i]);
                }
            }
        }
        if (idsToDelete.length > 0) {
            await this.collection.delete({ ids: idsToDelete });
        }
        return idsToDelete.length;
    }
    async count() {
        this.ensureInitialized();
        return await this.collection.count();
    }
    async isAvailable() {
        if (!this.client)
            return false;
        try {
            await this.client.heartbeat();
            return true;
        }
        catch {
            return false;
        }
    }
    async close() {
        this.collection = null;
        this.client = null;
        this.initialized = false;
    }
    ensureInitialized() {
        if (!this.initialized || !this.collection) {
            throw new Error('ChromaDBContextStore not initialized. Call initialize() first.');
        }
    }
    /**
     * Parse ChromaDB query results (with distances) into StoreQueryResult
     */
    parseQueryResults(results, minSimilarity) {
        const output = [];
        // Results are nested arrays (one array per query)
        const ids = results.ids[0] ?? [];
        const distances = results.distances[0] ?? [];
        const metadatas = results.metadatas[0] ?? [];
        const documents = results.documents[0] ?? [];
        const embeddings = results.embeddings[0] ?? [];
        for (let i = 0; i < ids.length; i++) {
            const metadata = metadatas[i];
            if (!metadata)
                continue;
            // ChromaDB returns L2 distance for cosine space: distance = 1 - similarity
            // So similarity = 1 - distance
            const distance = distances[i] ?? 0;
            const similarity = 1 - distance;
            // Skip if below minimum similarity
            if (minSimilarity !== undefined && similarity < minSimilarity) {
                continue;
            }
            const entry = this.metadataToEntry(ids[i], metadata, documents[i] ?? '', embeddings[i] ?? undefined);
            output.push({ entry, similarity });
        }
        return output;
    }
    /**
     * Parse ChromaDB get results (no distances) into StoreQueryResult
     */
    parseGetResults(results) {
        const output = [];
        for (let i = 0; i < results.ids.length; i++) {
            const metadata = results.metadatas[i];
            if (!metadata)
                continue;
            const entry = this.metadataToEntry(results.ids[i], metadata, results.documents[i] ?? '', results.embeddings[i] ?? undefined);
            output.push({ entry });
        }
        return output;
    }
    /**
     * Convert ChromaDB metadata back to ContextEntry
     */
    metadataToEntry(id, metadata, document, embedding) {
        return {
            id,
            type: metadata.type,
            content: document || metadata.content,
            embedding,
            source: {
                taskId: metadata.taskId ?? undefined,
                phase: metadata.phase ?? undefined,
                timestamp: new Date(metadata.sourceTimestamp),
            },
            relevance: {
                intents: JSON.parse(metadata.intents || '[]'),
                filePatterns: JSON.parse(metadata.filePatterns || '[]'),
            },
            metadata: {},
            createdAt: new Date(metadata.createdAt),
            lastAccessedAt: metadata.lastAccessedAt ? new Date(metadata.lastAccessedAt) : undefined,
        };
    }
}
/**
 * Factory function to create a context store based on config
 */
export function createContextStore(config) {
    if (config.provider === 'chromadb' && config.chromadb) {
        return new ChromaDBContextStore(config.chromadb);
    }
    // Default to memory store with optional LRU eviction
    return new MemoryContextStore({
        maxEntries: config.maxEntries,
    });
}
//# sourceMappingURL=context-store.js.map