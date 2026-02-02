/**
 * Global Context Module - Dev Infrastructure
 *
 * Exports the public API for the agent memory system.
 */

// Types
export type {
  ContextEntryType,
  ContextEntry,
  ContextEntrySource,
  ContextEntryRelevance,
  ContextQuery,
  RetrievedContext,
  IngestionInput,
  GlobalContextConfig,
  EmbeddingConfig,
  ChromaDBStoreConfig,
  RetrievalConfig,
  IngestionConfig,
} from './types.js';

export {
  DEFAULT_CONTEXT_CONFIG,
  isContextEntryType,
  createContextEntry,
} from './types.js';

// Embedding provider
export type { IEmbeddingProvider } from './embedding-provider.js';
export {
  LocalEmbeddingProvider,
  OpenAIEmbeddingProvider,
  MistralEmbeddingProvider,
  createEmbeddingProvider,
  cosineSimilarity,
} from './embedding-provider.js';

// Context store
export type {
  IContextStore,
  StoreQueryOptions,
  StoreQueryResult,
} from './context-store.js';
export {
  MemoryContextStore,
  ChromaDBContextStore,
  createContextStore,
} from './context-store.js';

// Services
export { RetrievalService, type RetrievalServiceOptions } from './retrieval.service.js';
export { IngestionService, type IngestionServiceOptions } from './ingestion.service.js';

// Main service
export {
  GlobalContextService,
  getGlobalContextService,
  type GlobalContextStatus,
} from './global-context.service.js';
