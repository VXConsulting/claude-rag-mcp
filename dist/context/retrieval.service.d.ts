/**
 * Retrieval Service - Dev Infrastructure
 *
 * Queries the context store and formats results for prompt injection.
 * Handles similarity search, recency weighting, and prompt formatting.
 */
import type { ContextQuery, RetrievedContext, RetrievalConfig } from './types.js';
import type { IContextStore } from './context-store.js';
import type { IEmbeddingProvider } from './embedding-provider.js';
export interface RetrievalServiceOptions {
    store: IContextStore;
    embeddingProvider: IEmbeddingProvider;
    config?: Partial<RetrievalConfig>;
}
/**
 * RetrievalService handles querying and scoring context entries
 */
export declare class RetrievalService {
    private store;
    private embeddingProvider;
    private config;
    constructor(options: RetrievalServiceOptions);
    /**
     * Retrieve relevant context entries for a query
     */
    retrieve(query: ContextQuery): Promise<RetrievedContext[]>;
    /**
     * Format retrieved entries for injection into an agent prompt
     */
    formatForPrompt(entries: RetrievedContext[]): string;
    /**
     * Calculate recency score (0-1) based on entry age
     */
    private calculateRecencyScore;
    /**
     * Group entries by type
     */
    private groupByType;
    /**
     * Format entry type name for display
     */
    private formatTypeName;
    /**
     * Extract a title from content (first line or truncated)
     */
    private extractTitle;
    /**
     * Truncate content to a maximum length
     */
    private truncateContent;
}
//# sourceMappingURL=retrieval.service.d.ts.map