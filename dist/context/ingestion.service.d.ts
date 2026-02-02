/**
 * Ingestion Service - Dev Infrastructure
 *
 * Extracts knowledge from completed tasks and stores it in the context store.
 * Parses phase results to identify architecture decisions, patterns, lessons, etc.
 */
import type { IngestionConfig, IngestionInput } from './types.js';
import type { IContextStore } from './context-store.js';
import type { IEmbeddingProvider } from './embedding-provider.js';
export interface IngestionServiceOptions {
    store: IContextStore;
    embeddingProvider: IEmbeddingProvider;
    config?: Partial<IngestionConfig>;
}
/**
 * IngestionService extracts and stores knowledge from task results
 */
export declare class IngestionService {
    private store;
    private embeddingProvider;
    private config;
    constructor(options: IngestionServiceOptions);
    /**
     * Ingest knowledge from a completed task
     * @returns Number of entries created
     */
    ingest(input: IngestionInput): Promise<number>;
    /**
     * Extract knowledge entries from content
     */
    private extractFromContent;
    /**
     * Extract knowledge from an artifact based on its type and phase
     */
    private extractFromArtifact;
    /**
     * Extract architecture decisions from plan content
     */
    private extractArchitectureDecisions;
    /**
     * Extract code patterns from code artifacts
     */
    private extractCodePatterns;
    /**
     * Extract lessons and anti-patterns from review content
     */
    private extractReviewInsights;
    /**
     * Classify content into an entry type based on patterns
     */
    private classifyContent;
    /**
     * Extract relevance metadata from content
     */
    private extractRelevance;
    /**
     * Convert a file path to a glob pattern
     */
    private pathToPattern;
    /**
     * Split content into meaningful sections
     */
    private splitIntoSections;
    /**
     * Deduplicate entries with similar content
     */
    private deduplicateEntries;
    /**
     * Add embeddings to entries
     */
    private addEmbeddings;
}
//# sourceMappingURL=ingestion.service.d.ts.map