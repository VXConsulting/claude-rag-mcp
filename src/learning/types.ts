/**
 * Learning Module Types - Dev Infrastructure
 *
 * Core types and interfaces for the failure capture and root cause analysis system.
 * Enables learning from pipeline failures to improve future executions.
 */

import { randomUUID } from 'node:crypto';

/**
 * Types of failures that can occur during pipeline execution
 */
export type FailureType =
  | 'test_failure'           // Tests failed during test phase
  | 'review_rejection'       // Code review rejected the changes
  | 'quality_gate_violation' // Quality thresholds not met
  | 'timeout'                // Phase or agent timed out
  | 'agent_error'            // Agent produced an error response
  | 'other';                 // Unclassified failure

/**
 * Error details captured from a failure
 */
export interface FailureError {
  /** Error message */
  message: string;
  /** Stack trace if available */
  stack?: string;
  /** Error code if applicable */
  code?: string;
}

/**
 * Context surrounding a failure
 */
export interface FailureContext {
  /** Outputs from previous phases */
  previousOutputs: Record<string, string>;
  /** Feedback from agents involved in the failure */
  agentFeedback?: string;
  /** Files involved in the failure */
  files?: string[];
}

/**
 * Resolution attempt for a failure
 */
export interface FailureResolution {
  /** Which retry attempt this was */
  attempt: number;
  /** Whether the retry succeeded */
  success: boolean;
  /** Description of changes made during retry */
  changes?: string;
}

/**
 * A captured failure case from pipeline execution
 */
export interface FailureCase {
  /** Unique identifier */
  id: string;
  /** When the failure occurred */
  timestamp: Date;
  /** ID of the factory task */
  taskId: string;
  /** Original user intent */
  taskIntent: string;
  /** Phase where failure occurred */
  phase: string;
  /** Classification of the failure */
  failureType: FailureType;
  /** Agent that produced the failure */
  failingAgent: string;
  /** Error details */
  error: FailureError;
  /** Context surrounding the failure */
  context: FailureContext;
  /** Code snapshot if relevant */
  codeSnapshot?: string;
  /** Resolution details if retry attempted */
  resolution?: FailureResolution;
  /** Whether this failure has been analyzed */
  analyzed: boolean;
  /** ID of the analysis if analyzed */
  analysisId?: string;
}

/**
 * Categories of root causes identified by the RCI agent
 */
export type RootCauseCategory =
  | 'specification_ambiguity'  // Unclear or incomplete requirements
  | 'missing_context'          // Insufficient context provided
  | 'incorrect_pattern'        // Wrong design pattern used
  | 'tooling_limitation'       // Tool or provider limitation
  | 'external_dependency'      // External service/API issue
  | 'timeout_resource'         // Resource constraints
  | 'data_edge_case'           // Unexpected data format/value
  | 'other';                   // Unclassified root cause

/**
 * A single root cause identified in the analysis
 */
export interface RootCause {
  /** Category of the root cause */
  category: RootCauseCategory;
  /** Detailed description of the root cause */
  description: string;
  /** Evidence supporting this identification */
  evidence: string;
}

/**
 * Root cause analysis produced by the RCI agent
 */
export interface RootCauseAnalysis {
  /** Unique identifier */
  id: string;
  /** ID of the failure case analyzed */
  failureCaseId: string;
  /** When the analysis was performed */
  analyzedAt: Date;
  /** Identified root causes (may be multiple) */
  rootCauses: RootCause[];
  /** Key lesson learned from this failure */
  lesson: string;
  /** Preventative measure to avoid similar failures */
  preventativeMeasure: string;
  /** IDs of related failure cases */
  relatedCases: string[];
  /** Confidence score (0-1) in the analysis */
  confidence: number;
  /** Whether this has been ingested into global context */
  ingested: boolean;
  /** IDs of context entries created from this analysis */
  contextEntryIds?: string[];
}

/**
 * Configuration for the failure database
 */
export interface FailureDBConfig {
  /** Path to the SQLite database file */
  dbPath: string;
  /** Maximum number of failures to retain */
  maxFailures?: number;
  /** Days to retain failures before pruning */
  retentionDays?: number;
}

/**
 * Configuration for the RCI processor
 */
export interface ProcessorConfig {
  /** Interval between batch processing runs (ms) */
  processingInterval: number;
  /** Number of failures to process per batch */
  batchSize: number;
  /** Minimum confidence score to ingest into global context */
  minConfidenceForIngestion: number;
  /** Maximum concurrent analyses */
  concurrency: number;
}

/**
 * Complete configuration for the learning module
 */
export interface LearningConfig {
  /** Whether the learning system is enabled */
  enabled: boolean;
  /** Failure database configuration */
  failureDB: FailureDBConfig;
  /** RCI processor configuration */
  processor: ProcessorConfig;
}

/**
 * Default configuration (disabled by default for backward compatibility)
 */
export const DEFAULT_LEARNING_CONFIG: LearningConfig = {
  enabled: false,
  failureDB: {
    dbPath: '.dev-factory/failures.db',
    maxFailures: 1000,
    retentionDays: 90,
  },
  processor: {
    processingInterval: 60000,  // 1 minute
    batchSize: 5,
    minConfidenceForIngestion: 0.7,
    concurrency: 2,
  },
};

/**
 * Type guard for FailureType
 */
export function isFailureType(value: string): value is FailureType {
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
export function isRootCauseCategory(value: string): value is RootCauseCategory {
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
export function createFailureCase(
  partial: Pick<FailureCase, 'taskId' | 'taskIntent' | 'phase' | 'failureType' | 'failingAgent' | 'error' | 'context'> & Partial<FailureCase>,
): FailureCase {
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
export function createRootCauseAnalysis(
  partial: Pick<RootCauseAnalysis, 'failureCaseId' | 'rootCauses' | 'lesson' | 'preventativeMeasure' | 'confidence'> & Partial<RootCauseAnalysis>,
): RootCauseAnalysis {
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
