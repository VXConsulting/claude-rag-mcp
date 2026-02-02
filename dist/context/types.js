/**
 * Global Context Types - Dev Infrastructure
 *
 * Core types and interfaces for the agent memory system.
 * Enables knowledge sharing across tasks and time via vector storage.
 */
import { randomUUID } from 'node:crypto';
/**
 * Default configuration (disabled by default for backward compatibility)
 */
export const DEFAULT_CONTEXT_CONFIG = {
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
export function isContextEntryType(value) {
    return ['architecture', 'pattern', 'style', 'lesson', 'anti-pattern'].includes(value);
}
/**
 * Helper to create a context entry with defaults
 */
export function createContextEntry(partial) {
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
//# sourceMappingURL=types.js.map