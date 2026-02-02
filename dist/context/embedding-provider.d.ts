/**
 * Embedding Provider - Dev Infrastructure
 *
 * Generates vector embeddings for semantic search.
 * Supports local (hash-based) and OpenAI providers.
 */
import type { EmbeddingConfig } from './types.js';
/**
 * Interface for embedding providers
 */
export interface IEmbeddingProvider {
    /** Provider name for identification */
    readonly name: string;
    /** Embedding dimension */
    readonly dimension: number;
    /**
     * Generate an embedding for a single text
     */
    embed(text: string): Promise<number[]>;
    /**
     * Generate embeddings for multiple texts (batch)
     */
    embedBatch(texts: string[]): Promise<number[][]>;
    /**
     * Check if the provider is available/configured
     */
    isAvailable(): Promise<boolean>;
}
/**
 * Local embedding provider using hash-based vectors.
 * Fast and deterministic, suitable for testing and basic similarity.
 * NOT suitable for production semantic search.
 */
export declare class LocalEmbeddingProvider implements IEmbeddingProvider {
    readonly name = "local";
    readonly dimension: number;
    constructor(dimension?: number);
    embed(text: string): Promise<number[]>;
    embedBatch(texts: string[]): Promise<number[][]>;
    isAvailable(): Promise<boolean>;
    /**
     * Convert text to a deterministic vector using hashing.
     * Uses character n-grams for basic semantic similarity.
     */
    private hashToVector;
    /**
     * Simple string hash function (djb2 variant)
     */
    private simpleHash;
}
/**
 * OpenAI embedding provider for production semantic search.
 * Requires OPENAI_API_KEY environment variable or config.
 */
export declare class OpenAIEmbeddingProvider implements IEmbeddingProvider {
    readonly name = "openai";
    readonly dimension: number;
    private readonly model;
    private readonly apiKey;
    constructor(config?: Partial<EmbeddingConfig>);
    embed(text: string): Promise<number[]>;
    embedBatch(texts: string[]): Promise<number[][]>;
    isAvailable(): Promise<boolean>;
}
/**
 * Mistral embedding provider for production semantic search.
 * Uses the mistral-embed model (1024 dimensions).
 * Requires MISTRAL_API_KEY environment variable or config.
 */
export declare class MistralEmbeddingProvider implements IEmbeddingProvider {
    readonly name = "mistral";
    readonly dimension = 1024;
    private readonly model;
    private readonly apiKey;
    constructor(config?: Partial<EmbeddingConfig>);
    embed(text: string): Promise<number[]>;
    embedBatch(texts: string[]): Promise<number[][]>;
    isAvailable(): Promise<boolean>;
}
/**
 * Factory function to create an embedding provider based on config
 */
export declare function createEmbeddingProvider(config?: EmbeddingConfig): IEmbeddingProvider;
/**
 * Compute cosine similarity between two vectors
 */
export declare function cosineSimilarity(a: number[], b: number[]): number;
//# sourceMappingURL=embedding-provider.d.ts.map