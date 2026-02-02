/**
 * Learning Module - Dev Infrastructure
 *
 * Provides failure capture and storage for learning from execution failures.
 * Simplified module: captures failures without automatic RCI analysis.
 */

// Types
export type {
  FailureType,
  FailureError,
  FailureContext,
  FailureResolution,
  FailureCase,
  RootCauseCategory,
  RootCause,
  RootCauseAnalysis,
  FailureDBConfig,
  ProcessorConfig,
  LearningConfig,
} from './types.js';

export {
  DEFAULT_LEARNING_CONFIG,
  isFailureType,
  isRootCauseCategory,
  createFailureCase,
  createRootCauseAnalysis,
} from './types.js';

// Database
export type { IFailureDB } from './failure-db.js';
export { MemoryFailureDB, SQLiteFailureDB, createFailureDB } from './failure-db.js';

// Services
export {
  FailureCaptureService,
  getFailureCaptureService,
  setFailureCaptureService,
} from './failure-capture.service.js';

export {
  LearningService,
  getLearningService,
  resetLearningService,
} from './learning.service.js';

// Metrics
export type {
  MetricsWindow,
  SuccessRate,
  FailureDistribution,
  RootCauseDistribution,
  PhaseMetrics,
  TrendPoint,
  ImprovementTrend,
  MetricsSnapshot,
} from './metrics.service.js';

export {
  MetricsService,
  getMetricsService,
  resetMetricsService,
} from './metrics.service.js';
