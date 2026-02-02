/**
 * Dev Infrastructure - RAG Context & Learning
 *
 * Simplified plugin providing:
 * - Global context (RAG) system for project knowledge
 * - Failure capture for learning from errors
 *
 * Factory orchestration removed in v2.0.0 in favor of native Claude Code.
 */
export * from './types/index.js';
export * from './errors/index.js';
export * from './mcp/index.js';
export type { DevFactoryConfig, QualityConfig } from './config/config.interface.js';
export { loadConfig, mergeConfigs } from './config/config-loader.js';
export { getGlobalContextService, GlobalContextService, DEFAULT_CONTEXT_CONFIG } from './context/index.js';
export type { ContextEntry, ContextQuery, IngestionInput, GlobalContextConfig } from './context/types.js';
export { getLearningService, getFailureCaptureService, DEFAULT_LEARNING_CONFIG } from './learning/index.js';
export type { FailureCase } from './learning/types.js';
//# sourceMappingURL=index.d.ts.map