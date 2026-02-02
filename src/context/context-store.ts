/**
 * Context Store - Dev Infrastructure
 *
 * Persistence layer for global context entries.
 * Supports in-memory and ChromaDB backends.
 */

import type { ContextEntry, ContextEntryType, GlobalContextConfig } from './types.js';
import { cosineSimilarity } from './embedding-provider.js';
import { ChromaClient, type Collection, type Metadata, type Where } from 'chromadb';

/**
 * Query options for the context store
 */
export interface StoreQueryOptions {
  /** Query embedding for similarity search */
  embedding?: number[];
  /** Filter by entry types */
  types?: ContextEntryType[];
  /** Maximum number of results */
  limit?: number;
  /** Minimum similarity score (if embedding provided) */
  minSimilarity?: number;
}

/**
 * Result from a store query
 */
export interface StoreQueryResult {
  entry: ContextEntry;
  similarity?: number;
}

/**
 * Interface for context storage backends
 */
export interface IContextStore {
  /** Store name for identification */
  readonly name: string;

  /**
   * Initialize the store (create collections, connect, etc.)
   */
  initialize(): Promise<void>;

  /**
   * Add one or more context entries
   */
  add(entries: ContextEntry[]): Promise<void>;

  /**
   * Query entries by similarity and/or filters
   */
  query(options: StoreQueryOptions): Promise<StoreQueryResult[]>;

  /**
   * Get a single entry by ID
   */
  get(id: string): Promise<ContextEntry | undefined>;

  /**
   * Update an entry's lastAccessedAt timestamp
   */
  touch(id: string): Promise<void>;

  /**
   * Delete entries by ID
   */
  delete(ids: string[]): Promise<void>;

  /**
   * Delete entries older than a given date
   */
  prune(olderThan: Date): Promise<number>;

  /**
   * Get total count of entries
   */
  count(): Promise<number>;

  /**
   * Check if store is available/connected
   */
  isAvailable(): Promise<boolean>;

  /**
   * Close/cleanup the store
   */
  close(): Promise<void>;
}

/**
 * Options for MemoryContextStore
 */
export interface MemoryContextStoreOptions {
  /** Maximum number of entries (0 = unlimited) */
  maxEntries?: number;
}

/**
 * In-memory context store for testing and simple use cases.
 * Does not persist across restarts.
 * Supports LRU eviction when maxEntries is set.
 */
export class MemoryContextStore implements IContextStore {
  readonly name = 'memory';

  private entries: Map<string, ContextEntry> = new Map();
  private initialized = false;
  private readonly maxEntries: number;

  constructor(options?: MemoryContextStoreOptions) {
    this.maxEntries = options?.maxEntries ?? 0;
  }

  async initialize(): Promise<void> {
    this.initialized = true;
  }

  async add(entries: ContextEntry[]): Promise<void> {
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
  private evictIfNeeded(): void {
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

  async query(options: StoreQueryOptions): Promise<StoreQueryResult[]> {
    this.ensureInitialized();

    let results: StoreQueryResult[] = [];

    for (const entry of this.entries.values()) {
      // Filter by type if specified
      if (options.types && options.types.length > 0) {
        if (!options.types.includes(entry.type)) {
          continue;
        }
      }

      // Calculate similarity if embedding provided
      let similarity: number | undefined;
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
    } else {
      // Sort by createdAt (most recent first) if no embedding
      results.sort((a, b) => b.entry.createdAt.getTime() - a.entry.createdAt.getTime());
    }

    // Apply limit
    if (options.limit !== undefined && options.limit > 0) {
      results = results.slice(0, options.limit);
    }

    return results;
  }

  async get(id: string): Promise<ContextEntry | undefined> {
    this.ensureInitialized();
    return this.entries.get(id);
  }

  async touch(id: string): Promise<void> {
    this.ensureInitialized();
    const entry = this.entries.get(id);
    if (entry) {
      entry.lastAccessedAt = new Date();
    }
  }

  async delete(ids: string[]): Promise<void> {
    this.ensureInitialized();
    for (const id of ids) {
      this.entries.delete(id);
    }
  }

  async prune(olderThan: Date): Promise<number> {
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

  async count(): Promise<number> {
    this.ensureInitialized();
    return this.entries.size;
  }

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async close(): Promise<void> {
    this.entries.clear();
    this.initialized = false;
  }

  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error('MemoryContextStore not initialized. Call initialize() first.');
    }
  }

  /**
   * Get all entries (for testing)
   */
  getAll(): ContextEntry[] {
    return Array.from(this.entries.values());
  }
}

/**
 * ChromaDB metadata structure for context entries
 * Note: ChromaDB metadata only accepts string | number | boolean | null
 */
interface ChromaContextMetadata extends Metadata {
  type: string;
  content: string;
  intents: string; // JSON stringified array
  filePatterns: string; // JSON stringified array
  taskId: string | null;
  phase: string | null;
  sourceTimestamp: string; // ISO string
  createdAt: string; // ISO string
  lastAccessedAt: string | null; // ISO string
}

/**
 * ChromaDB context store for persistent vector storage.
 * Requires ChromaDB server to be running.
 */
export class ChromaDBContextStore implements IContextStore {
  readonly name = 'chromadb';

  private readonly persistDir: string;
  private readonly collectionName: string;
  private readonly host: string;
  private readonly port: number;
  private client: ChromaClient | null = null;
  private collection: Collection | null = null;
  private initialized = false;

  constructor(config: {
    persistDir: string;
    collectionName?: string;
    host?: string;
    port?: number;
  }) {
    this.persistDir = config.persistDir;
    this.collectionName = config.collectionName ?? 'dev-factory-context';
    this.host = config.host ?? 'localhost';
    this.port = config.port ?? 8000;
  }

  async initialize(): Promise<void> {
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
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Failed to connect to ChromaDB at ${this.host}:${this.port}: ${message}. ` +
        'Ensure ChromaDB server is running (docker run -p 8000:8000 chromadb/chroma)',
      );
    }
  }

  async add(entries: ContextEntry[]): Promise<void> {
    this.ensureInitialized();
    if (entries.length === 0) return;

    const ids: string[] = [];
    const embeddings: number[][] = [];
    const metadatas: ChromaContextMetadata[] = [];
    const documents: string[] = [];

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

    await this.collection!.upsert({
      ids,
      embeddings,
      metadatas,
      documents,
    });
  }

  async query(options: StoreQueryOptions): Promise<StoreQueryResult[]> {
    this.ensureInitialized();

    const nResults = options.limit ?? 10;

    // Build where clause for type filtering
    let where: Where | undefined;
    if (options.types && options.types.length > 0) {
      if (options.types.length === 1) {
        where = { type: { $eq: options.types[0] } };
      } else {
        where = { type: { $in: options.types } };
      }
    }

    // Query with embedding similarity
    if (options.embedding) {
      const results = await this.collection!.query({
        queryEmbeddings: [options.embedding],
        nResults,
        where,
        include: ['metadatas', 'documents', 'embeddings', 'distances'],
      });

      return this.parseQueryResults(results, options.minSimilarity);
    }

    // Query without embedding (just filter by type)
    const results = await this.collection!.get({
      where,
      limit: nResults,
      include: ['metadatas', 'documents', 'embeddings'],
    });

    return this.parseGetResults(results);
  }

  async get(id: string): Promise<ContextEntry | undefined> {
    this.ensureInitialized();

    const results = await this.collection!.get({
      ids: [id],
      include: ['metadatas', 'documents', 'embeddings'],
    });

    if (results.ids.length === 0) {
      return undefined;
    }

    const parsed = this.parseGetResults(results);
    return parsed[0]?.entry;
  }

  async touch(id: string): Promise<void> {
    this.ensureInitialized();

    // Get existing entry
    const results = await this.collection!.get({
      ids: [id],
      include: ['metadatas', 'embeddings', 'documents'],
    });

    if (results.ids.length === 0) return;

    const metadata = results.metadatas[0] as ChromaContextMetadata | null;
    if (!metadata) return;

    // Update lastAccessedAt
    await this.collection!.upsert({
      ids: [id],
      embeddings: results.embeddings[0] ? [results.embeddings[0]] : undefined,
      documents: results.documents[0] ? [results.documents[0]] : undefined,
      metadatas: [{
        ...metadata,
        lastAccessedAt: new Date().toISOString(),
      }],
    });
  }

  async delete(ids: string[]): Promise<void> {
    this.ensureInitialized();
    if (ids.length === 0) return;

    await this.collection!.delete({ ids });
  }

  async prune(olderThan: Date): Promise<number> {
    this.ensureInitialized();

    // Get all entries
    const results = await this.collection!.get({
      include: ['metadatas'],
    });

    const idsToDelete: string[] = [];
    const threshold = olderThan.getTime();

    for (let i = 0; i < results.ids.length; i++) {
      const metadata = results.metadatas[i] as ChromaContextMetadata | null;
      if (metadata?.createdAt) {
        const createdAt = new Date(metadata.createdAt).getTime();
        if (createdAt < threshold) {
          idsToDelete.push(results.ids[i]);
        }
      }
    }

    if (idsToDelete.length > 0) {
      await this.collection!.delete({ ids: idsToDelete });
    }

    return idsToDelete.length;
  }

  async count(): Promise<number> {
    this.ensureInitialized();
    return await this.collection!.count();
  }

  async isAvailable(): Promise<boolean> {
    if (!this.client) return false;
    try {
      await this.client.heartbeat();
      return true;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    this.collection = null;
    this.client = null;
    this.initialized = false;
  }

  private ensureInitialized(): void {
    if (!this.initialized || !this.collection) {
      throw new Error('ChromaDBContextStore not initialized. Call initialize() first.');
    }
  }

  /**
   * Parse ChromaDB query results (with distances) into StoreQueryResult
   */
  private parseQueryResults(
    results: {
      ids: string[][];
      distances: (number | null)[][];
      metadatas: (Metadata | null)[][];
      documents: (string | null)[][];
      embeddings: (number[] | null)[][];
    },
    minSimilarity?: number,
  ): StoreQueryResult[] {
    const output: StoreQueryResult[] = [];

    // Results are nested arrays (one array per query)
    const ids = results.ids[0] ?? [];
    const distances = results.distances[0] ?? [];
    const metadatas = results.metadatas[0] ?? [];
    const documents = results.documents[0] ?? [];
    const embeddings = results.embeddings[0] ?? [];

    for (let i = 0; i < ids.length; i++) {
      const metadata = metadatas[i] as ChromaContextMetadata | null;
      if (!metadata) continue;

      // ChromaDB returns L2 distance for cosine space: distance = 1 - similarity
      // So similarity = 1 - distance
      const distance = distances[i] ?? 0;
      const similarity = 1 - distance;

      // Skip if below minimum similarity
      if (minSimilarity !== undefined && similarity < minSimilarity) {
        continue;
      }

      const entry = this.metadataToEntry(
        ids[i],
        metadata,
        documents[i] ?? '',
        embeddings[i] ?? undefined,
      );

      output.push({ entry, similarity });
    }

    return output;
  }

  /**
   * Parse ChromaDB get results (no distances) into StoreQueryResult
   */
  private parseGetResults(results: {
    ids: string[];
    metadatas: (Metadata | null)[];
    documents: (string | null)[];
    embeddings: (number[] | null)[];
  }): StoreQueryResult[] {
    const output: StoreQueryResult[] = [];

    for (let i = 0; i < results.ids.length; i++) {
      const metadata = results.metadatas[i] as ChromaContextMetadata | null;
      if (!metadata) continue;

      const entry = this.metadataToEntry(
        results.ids[i],
        metadata,
        results.documents[i] ?? '',
        results.embeddings[i] ?? undefined,
      );

      output.push({ entry });
    }

    return output;
  }

  /**
   * Convert ChromaDB metadata back to ContextEntry
   */
  private metadataToEntry(
    id: string,
    metadata: ChromaContextMetadata,
    document: string,
    embedding?: number[],
  ): ContextEntry {
    return {
      id,
      type: metadata.type as ContextEntryType,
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
export function createContextStore(config: GlobalContextConfig): IContextStore {
  if (config.provider === 'chromadb' && config.chromadb) {
    return new ChromaDBContextStore(config.chromadb);
  }

  // Default to memory store with optional LRU eviction
  return new MemoryContextStore({
    maxEntries: config.maxEntries,
  });
}
