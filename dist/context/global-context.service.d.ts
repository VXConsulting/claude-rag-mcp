/**
 * Global Context Service - Dev Infrastructure
 *
 * Singleton facade for the context system.
 * Provides a unified interface for retrieval and ingestion.
 */
import type { GlobalContextConfig, ContextQuery, RetrievedContext, IngestionInput } from './types.js';
import { type IContextStore } from './context-store.js';
/**
 * Status information for the global context service
 */
export interface GlobalContextStatus {
    enabled: boolean;
    initialized: boolean;
    provider: string;
    embeddingProvider: string;
    entryCount: number;
}
/**
 * GlobalContextService is the main entry point for the context system
 */
export declare class GlobalContextService {
    private static instance;
    private config;
    private store;
    private embeddingProvider;
    private retrievalService;
    private ingestionService;
    private initialized;
    private initializationError;
    private constructor();
    /**
     * Get the singleton instance
     */
    static getInstance(config?: Partial<GlobalContextConfig>): GlobalContextService;
    /**
     * Reset the singleton instance (for testing)
     */
    static resetInstance(): void;
    /**
     * Initialize the context service
     */
    initialize(): Promise<void>;
    /**
     * Check if the service is enabled and initialized
     */
    isEnabled(): boolean;
    /**
     * Get service status
     */
    getStatus(): Promise<GlobalContextStatus>;
    /**
     * Retrieve relevant context for a query
     */
    retrieve(query: ContextQuery): Promise<RetrievedContext[]>;
    /**
     * Format retrieved context for prompt injection
     */
    formatForPrompt(entries: RetrievedContext[]): string;
    /**
     * Ingest knowledge from a completed task
     */
    ingest(input: IngestionInput): Promise<number>;
    /**
     * Get the underlying store (for advanced operations)
     */
    getStore(): IContextStore | null;
    /**
     * Close the service and release resources
     */
    close(): Promise<void>;
}
/**
 * Convenience function to get the singleton instance
 */
export declare function getGlobalContextService(config?: Partial<GlobalContextConfig>): GlobalContextService;
//# sourceMappingURL=global-context.service.d.ts.map