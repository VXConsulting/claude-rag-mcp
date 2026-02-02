/**
 * Global Context Module - Dev Infrastructure
 *
 * Exports the public API for the agent memory system.
 */
export { DEFAULT_CONTEXT_CONFIG, isContextEntryType, createContextEntry, } from './types.js';
export { LocalEmbeddingProvider, OpenAIEmbeddingProvider, MistralEmbeddingProvider, createEmbeddingProvider, cosineSimilarity, } from './embedding-provider.js';
export { MemoryContextStore, ChromaDBContextStore, createContextStore, } from './context-store.js';
// Services
export { RetrievalService } from './retrieval.service.js';
export { IngestionService } from './ingestion.service.js';
// Main service
export { GlobalContextService, getGlobalContextService, } from './global-context.service.js';
//# sourceMappingURL=index.js.map