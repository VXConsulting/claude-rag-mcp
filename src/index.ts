/**
 * Dev Infrastructure - RAG Context & Learning
 *
 * Simplified plugin providing:
 * - Global context (RAG) system for project knowledge
 * - Failure capture for learning from errors
 *
 * Factory orchestration removed in v2.0.0 in favor of native Claude Code.
 */

// Type definitions
export * from './types/index.js';

// Error types
export * from './errors/index.js';

// MCP server
export * from './mcp/index.js';

// Config
export type { DevFactoryConfig, QualityConfig } from './config/config.interface.js';
export { loadConfig, mergeConfigs } from './config/config-loader.js';

// Context - RAG system
export { getGlobalContextService, GlobalContextService, DEFAULT_CONTEXT_CONFIG } from './context/index.js';
export type { ContextEntry, ContextQuery, IngestionInput, GlobalContextConfig } from './context/types.js';

// Learning - failure capture
export { getLearningService, getFailureCaptureService, DEFAULT_LEARNING_CONFIG } from './learning/index.js';
export type { FailureCase } from './learning/types.js';
