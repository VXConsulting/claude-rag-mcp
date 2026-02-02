/**
 * Global Context Types - Dev Infrastructure
 *
 * Core types and interfaces for the agent memory system.
 * Enables knowledge sharing across tasks and time via vector storage.
 */

import { randomUUID } from 'node:crypto';

/**
 * Types of knowledge that can be stored in the global context
 */
export type ContextEntryType =
  | 'architecture'   // System design decisions, component structures
  | 'pattern'        // Reusable code patterns, idioms
  | 'style'          // Code style preferences, naming conventions
  | 'lesson'         // Learnings from successful implementations
  | 'anti-pattern';  // Things to avoid, past mistakes

/**
 * Source information for a context entry
 */
export interface ContextEntrySource {
  /** ID of the task that generated this entry */
  taskId?: string;
  /** Phase where this knowledge was extracted */
  phase?: string;
  /** When this entry was created */
  timestamp: Date;
}

/**
 * Relevance metadata for context retrieval
 */
export interface ContextEntryRelevance {
  /** Intent keywords this entry is relevant to */
  intents: string[];
  /** File patterns this entry applies to (e.g., "*.ts", "src/api/**") */
  filePatterns: string[];
}

/**
 * A single entry in the global context store
 */
export interface ContextEntry {
  /** Unique identifier */
  id: string;
  /** Type of knowledge */
  type: ContextEntryType;
  /** The actual content/knowledge */
  content: string;
  /** Vector embedding for semantic search (optional, provider-dependent) */
  embedding?: number[];
  /** Where this entry came from */
  source: ContextEntrySource;
  /** When and where this entry is relevant */
  relevance: ContextEntryRelevance;
  /** Additional metadata */
  metadata: Record<string, unknown>;
  /** When this entry was created */
  createdAt: Date;
  /** When this entry was last accessed (for recency weighting) */
  lastAccessedAt?: Date;
}

/**
 * Query parameters for context retrieval
 */
export interface ContextQuery {
  /** The intent or task description to match against */
  intent: string;
  /** Optional filter by entry types */
  types?: ContextEntryType[];
  /** Optional filter by file patterns */
  filePatterns?: string[];
  /** Override for topK results */
  topK?: number;
  /** Override for similarity threshold */
  similarityThreshold?: number;
}

/**
 * A retrieved context entry with relevance score
 */
export interface RetrievedContext {
  /** The context entry */
  entry: ContextEntry;
  /** Relevance score (0-1, higher is more relevant) */
  score: number;
  /** How the score was computed */
  scoreBreakdown?: {
    similarity: number;
    recency: number;
    typeBoost: number;
  };
}

/**
 * Input for ingesting knowledge from a completed task
 */
export interface IngestionInput {
  /** The task that was completed */
  task: {
    id: string;
    intent: string;
  };
  /** Results from each phase */
  phaseResults: Map<string, {
    summary: string;
    artifacts: Array<{ type: string; content: string; path?: string }>;
    status: string;
  }>;
}

/**
 * Embedding provider configuration
 */
export interface EmbeddingConfig {
  /** Provider for generating embeddings */
  provider: 'openai' | 'mistral' | 'local';
  /** Model to use (provider-specific) */
  model?: string;
  /** API key (for OpenAI or Mistral) */
  apiKey?: string;
  /** Embedding dimension (for validation) */
  dimension?: number;
}

/**
 * ChromaDB store configuration
 */
export interface ChromaDBStoreConfig {
  /** Directory for persistent storage */
  persistDir: string;
  /** Collection name (defaults to 'dev-factory-context') */
  collectionName?: string;
  /** ChromaDB server host (defaults to 'localhost') */
  host?: string;
  /** ChromaDB server port (defaults to 8000) */
  port?: number;
}

/**
 * Retrieval configuration
 */
export interface RetrievalConfig {
  /** Maximum number of entries to retrieve */
  topK: number;
  /** Minimum similarity score (0-1) */
  similarityThreshold: number;
  /** Weight for recency in final score (0-1) */
  recencyWeight: number;
}

/**
 * Ingestion configuration
 */
export interface IngestionConfig {
  /** Types of artifacts to extract and store */
  artifactTypes: ContextEntryType[];
  /** Whether to automatically archive old entries */
  autoArchive: boolean;
  /** Maximum age in days before archiving (if autoArchive is true) */
  maxAge?: number;
}

/**
 * Auto-injection configuration for RAG
 */
export interface AutoInjectConfig {
  /** Whether auto-injection is enabled */
  enabled: boolean;
  /** Maximum number of context entries to inject */
  topK: number;
  /** Types of context entries to inject (defaults to all) */
  types?: ContextEntryType[];
}

/**
 * Complete Global Context configuration
 */
export interface GlobalContextConfig {
  /** Whether the context system is enabled */
  enabled: boolean;
  /** Storage provider */
  provider: 'chromadb' | 'memory';
  /** Maximum entries for memory store (0 = unlimited, enables LRU eviction) */
  maxEntries?: number;
  /** ChromaDB-specific configuration */
  chromadb?: ChromaDBStoreConfig;
  /** Embedding generation configuration */
  embedding?: EmbeddingConfig;
  /** Retrieval configuration */
  retrieval: RetrievalConfig;
  /** Ingestion configuration */
  ingestion: IngestionConfig;
  /** Auto-inject relevant context into prompts */
  autoInject?: AutoInjectConfig;
}

/**
 * Default configuration (disabled by default for backward compatibility)
 */
export const DEFAULT_CONTEXT_CONFIG: GlobalContextConfig = {
  enabled: false,
  provider: 'memory',
  retrieval: {
    topK: 8,
    similarityThreshold: 0.7,
    recencyWeight: 0.2,
  },
  ingestion: {
    artifactTypes: ['architecture', 'pattern', 'style', 'lesson'],
    autoArchive: true,
    maxAge: 90,
  },
  autoInject: {
    enabled: false,
    topK: 5,
    types: ['architecture', 'lesson', 'anti-pattern'],
  },
};

/**
 * Type guards
 */
export function isContextEntryType(value: string): value is ContextEntryType {
  return ['architecture', 'pattern', 'style', 'lesson', 'anti-pattern'].includes(value);
}

/**
 * Helper to create a context entry with defaults
 */
export function createContextEntry(
  partial: Pick<ContextEntry, 'type' | 'content'> & Partial<ContextEntry>,
): ContextEntry {
  const now = new Date();
  return {
    id: partial.id ?? randomUUID(),
    type: partial.type,
    content: partial.content,
    embedding: partial.embedding,
    source: partial.source ?? { timestamp: now },
    relevance: partial.relevance ?? { intents: [], filePatterns: [] },
    metadata: partial.metadata ?? {},
    createdAt: partial.createdAt ?? now,
    lastAccessedAt: partial.lastAccessedAt,
  };
}
