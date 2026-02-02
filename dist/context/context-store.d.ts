/**
 * Context Store - Dev Infrastructure
 *
 * Persistence layer for global context entries.
 * Supports in-memory and ChromaDB backends.
 */
import type { ContextEntry, ContextEntryType, GlobalContextConfig } from './types.js';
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
export declare class MemoryContextStore implements IContextStore {
    readonly name = "memory";
    private entries;
    private initialized;
    private readonly maxEntries;
    constructor(options?: MemoryContextStoreOptions);
    initialize(): Promise<void>;
    add(entries: ContextEntry[]): Promise<void>;
    /**
     * Evict least recently accessed entries if over maxEntries limit
     */
    private evictIfNeeded;
    query(options: StoreQueryOptions): Promise<StoreQueryResult[]>;
    get(id: string): Promise<ContextEntry | undefined>;
    touch(id: string): Promise<void>;
    delete(ids: string[]): Promise<void>;
    prune(olderThan: Date): Promise<number>;
    count(): Promise<number>;
    isAvailable(): Promise<boolean>;
    close(): Promise<void>;
    private ensureInitialized;
    /**
     * Get all entries (for testing)
     */
    getAll(): ContextEntry[];
}
/**
 * ChromaDB context store for persistent vector storage.
 * Requires ChromaDB server to be running.
 */
export declare class ChromaDBContextStore implements IContextStore {
    readonly name = "chromadb";
    private readonly persistDir;
    private readonly collectionName;
    private readonly host;
    private readonly port;
    private client;
    private collection;
    private initialized;
    constructor(config: {
        persistDir: string;
        collectionName?: string;
        host?: string;
        port?: number;
    });
    initialize(): Promise<void>;
    add(entries: ContextEntry[]): Promise<void>;
    query(options: StoreQueryOptions): Promise<StoreQueryResult[]>;
    get(id: string): Promise<ContextEntry | undefined>;
    touch(id: string): Promise<void>;
    delete(ids: string[]): Promise<void>;
    prune(olderThan: Date): Promise<number>;
    count(): Promise<number>;
    isAvailable(): Promise<boolean>;
    close(): Promise<void>;
    private ensureInitialized;
    /**
     * Parse ChromaDB query results (with distances) into StoreQueryResult
     */
    private parseQueryResults;
    /**
     * Parse ChromaDB get results (no distances) into StoreQueryResult
     */
    private parseGetResults;
    /**
     * Convert ChromaDB metadata back to ContextEntry
     */
    private metadataToEntry;
}
/**
 * Factory function to create a context store based on config
 */
export declare function createContextStore(config: GlobalContextConfig): IContextStore;
//# sourceMappingURL=context-store.d.ts.map