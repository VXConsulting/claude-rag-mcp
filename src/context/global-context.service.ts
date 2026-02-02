/**
 * Global Context Service - Dev Infrastructure
 *
 * Singleton facade for the context system.
 * Provides a unified interface for retrieval and ingestion.
 */

import type {
  GlobalContextConfig,
  ContextQuery,
  RetrievedContext,
  IngestionInput,
} from './types.js';
import { DEFAULT_CONTEXT_CONFIG } from './types.js';
import { createContextStore, type IContextStore } from './context-store.js';
import { createEmbeddingProvider, type IEmbeddingProvider } from './embedding-provider.js';
import { RetrievalService } from './retrieval.service.js';
import { IngestionService } from './ingestion.service.js';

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
export class GlobalContextService {
  private static instance: GlobalContextService | null = null;

  private config: GlobalContextConfig;
  private store: IContextStore | null = null;
  private embeddingProvider: IEmbeddingProvider | null = null;
  private retrievalService: RetrievalService | null = null;
  private ingestionService: IngestionService | null = null;
  private initialized = false;
  private initializationError: Error | null = null;

  private constructor(config?: Partial<GlobalContextConfig>) {
    this.config = {
      ...DEFAULT_CONTEXT_CONFIG,
      ...config,
    };
  }

  /**
   * Get the singleton instance
   */
  static getInstance(config?: Partial<GlobalContextConfig>): GlobalContextService {
    if (!GlobalContextService.instance) {
      GlobalContextService.instance = new GlobalContextService(config);
    } else if (config) {
      // Update config if provided (for re-initialization)
      GlobalContextService.instance.config = {
        ...DEFAULT_CONTEXT_CONFIG,
        ...config,
      };
    }
    return GlobalContextService.instance;
  }

  /**
   * Reset the singleton instance (for testing)
   */
  static resetInstance(): void {
    if (GlobalContextService.instance) {
      GlobalContextService.instance.close().catch(() => {
        // Ignore close errors during reset
      });
      GlobalContextService.instance = null;
    }
  }

  /**
   * Initialize the context service
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    if (!this.config.enabled) {
      // Service is disabled, nothing to initialize
      return;
    }

    try {
      // Create embedding provider
      this.embeddingProvider = createEmbeddingProvider(this.config.embedding);

      // Create and initialize store
      this.store = createContextStore(this.config);
      await this.store.initialize();

      // Create services
      this.retrievalService = new RetrievalService({
        store: this.store,
        embeddingProvider: this.embeddingProvider,
        config: this.config.retrieval,
      });

      this.ingestionService = new IngestionService({
        store: this.store,
        embeddingProvider: this.embeddingProvider,
        config: this.config.ingestion,
      });

      this.initialized = true;
      this.initializationError = null;
    } catch (error) {
      this.initializationError = error instanceof Error ? error : new Error(String(error));
      // Don't rethrow - graceful degradation
      console.error(`GlobalContextService initialization failed: ${this.initializationError.message}`);
    }
  }

  /**
   * Check if the service is enabled and initialized
   */
  isEnabled(): boolean {
    return this.config.enabled && this.initialized && !this.initializationError;
  }

  /**
   * Get service status
   */
  async getStatus(): Promise<GlobalContextStatus> {
    return {
      enabled: this.config.enabled,
      initialized: this.initialized,
      provider: this.store?.name ?? 'none',
      embeddingProvider: this.embeddingProvider?.name ?? 'none',
      entryCount: this.store ? await this.store.count() : 0,
    };
  }

  /**
   * Retrieve relevant context for a query
   */
  async retrieve(query: ContextQuery): Promise<RetrievedContext[]> {
    if (!this.isEnabled() || !this.retrievalService) {
      return [];
    }

    try {
      return await this.retrievalService.retrieve(query);
    } catch (error) {
      console.error(`Context retrieval failed: ${error instanceof Error ? error.message : error}`);
      return [];
    }
  }

  /**
   * Format retrieved context for prompt injection
   */
  formatForPrompt(entries: RetrievedContext[]): string {
    if (!this.retrievalService || entries.length === 0) {
      return '';
    }

    return this.retrievalService.formatForPrompt(entries);
  }

  /**
   * Ingest knowledge from a completed task
   */
  async ingest(input: IngestionInput): Promise<number> {
    if (!this.isEnabled() || !this.ingestionService) {
      return 0;
    }

    try {
      return await this.ingestionService.ingest(input);
    } catch (error) {
      console.error(`Context ingestion failed: ${error instanceof Error ? error.message : error}`);
      return 0;
    }
  }

  /**
   * Get the underlying store (for advanced operations)
   */
  getStore(): IContextStore | null {
    return this.store;
  }

  /**
   * Close the service and release resources
   */
  async close(): Promise<void> {
    if (this.store) {
      await this.store.close();
    }
    this.initialized = false;
    this.store = null;
    this.embeddingProvider = null;
    this.retrievalService = null;
    this.ingestionService = null;
  }
}

/**
 * Convenience function to get the singleton instance
 */
export function getGlobalContextService(
  config?: Partial<GlobalContextConfig>,
): GlobalContextService {
  return GlobalContextService.getInstance(config);
}
