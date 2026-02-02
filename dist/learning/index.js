/**
 * Learning Module - Dev Infrastructure
 *
 * Provides failure capture and storage for learning from execution failures.
 * Simplified module: captures failures without automatic RCI analysis.
 */
export { DEFAULT_LEARNING_CONFIG, isFailureType, isRootCauseCategory, createFailureCase, createRootCauseAnalysis, } from './types.js';
export { MemoryFailureDB, SQLiteFailureDB, createFailureDB } from './failure-db.js';
// Services
export { FailureCaptureService, getFailureCaptureService, setFailureCaptureService, } from './failure-capture.service.js';
export { LearningService, getLearningService, resetLearningService, } from './learning.service.js';
export { MetricsService, getMetricsService, resetMetricsService, } from './metrics.service.js';
//# sourceMappingURL=index.js.map