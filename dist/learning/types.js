/**
 * Learning Module Types - Dev Infrastructure
 *
 * Core types and interfaces for the failure capture and root cause analysis system.
 * Enables learning from pipeline failures to improve future executions.
 */
import { randomUUID } from 'node:crypto';
/**
 * Default configuration (disabled by default for backward compatibility)
 */
export const DEFAULT_LEARNING_CONFIG = {
    enabled: false,
    failureDB: {
        dbPath: '.dev-factory/failures.db',
        maxFailures: 1000,
        retentionDays: 90,
    },
    processor: {
        processingInterval: 60000, // 1 minute
        batchSize: 5,
        minConfidenceForIngestion: 0.7,
        concurrency: 2,
    },
};
/**
 * Type guard for FailureType
 */
export function isFailureType(value) {
    return [
        'test_failure',
        'review_rejection',
        'quality_gate_violation',
        'timeout',
        'agent_error',
        'other',
    ].includes(value);
}
/**
 * Type guard for RootCauseCategory
 */
export function isRootCauseCategory(value) {
    return [
        'specification_ambiguity',
        'missing_context',
        'incorrect_pattern',
        'tooling_limitation',
        'external_dependency',
        'timeout_resource',
        'data_edge_case',
        'other',
    ].includes(value);
}
/**
 * Helper to create a failure case with defaults
 */
export function createFailureCase(partial) {
    const now = new Date();
    return {
        id: partial.id ?? randomUUID(),
        timestamp: partial.timestamp ?? now,
        taskId: partial.taskId,
        taskIntent: partial.taskIntent,
        phase: partial.phase,
        failureType: partial.failureType,
        failingAgent: partial.failingAgent,
        error: partial.error,
        context: partial.context,
        codeSnapshot: partial.codeSnapshot,
        resolution: partial.resolution,
        analyzed: partial.analyzed ?? false,
        analysisId: partial.analysisId,
    };
}
/**
 * Helper to create a root cause analysis with defaults
 */
export function createRootCauseAnalysis(partial) {
    const now = new Date();
    return {
        id: partial.id ?? randomUUID(),
        failureCaseId: partial.failureCaseId,
        analyzedAt: partial.analyzedAt ?? now,
        rootCauses: partial.rootCauses,
        lesson: partial.lesson,
        preventativeMeasure: partial.preventativeMeasure,
        relatedCases: partial.relatedCases ?? [],
        confidence: partial.confidence,
        ingested: partial.ingested ?? false,
        contextEntryIds: partial.contextEntryIds,
    };
}
//# sourceMappingURL=types.js.map