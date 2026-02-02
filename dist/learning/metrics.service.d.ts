/**
 * Metrics Service - Dev Infrastructure
 *
 * Tracks quality metrics for self-improvement feedback loops.
 * Monitors success rates, failure patterns, and improvement trends.
 */
import type { IFailureDB } from './failure-db.js';
import type { FailureType, RootCauseCategory } from './types.js';
/**
 * Time window for metrics aggregation
 */
export type MetricsWindow = '1h' | '24h' | '7d' | '30d' | 'all';
/**
 * Success rate by category
 */
export interface SuccessRate {
    total: number;
    successful: number;
    failed: number;
    rate: number;
}
/**
 * Failure distribution by type
 */
export interface FailureDistribution {
    type: FailureType;
    count: number;
    percentage: number;
}
/**
 * Root cause distribution
 */
export interface RootCauseDistribution {
    category: RootCauseCategory;
    count: number;
    percentage: number;
}
/**
 * Phase performance metrics
 */
export interface PhaseMetrics {
    phase: string;
    totalExecutions: number;
    failures: number;
    successRate: number;
    avgRetries: number;
}
/**
 * Trend data point
 */
export interface TrendPoint {
    timestamp: Date;
    value: number;
}
/**
 * Improvement trend
 */
export interface ImprovementTrend {
    metric: string;
    current: number;
    previous: number;
    change: number;
    improving: boolean;
}
/**
 * Complete metrics snapshot
 */
export interface MetricsSnapshot {
    window: MetricsWindow;
    generatedAt: Date;
    overall: SuccessRate;
    byPhase: PhaseMetrics[];
    failureDistribution: FailureDistribution[];
    rootCauseDistribution: RootCauseDistribution[];
    trends: ImprovementTrend[];
    topLessons: Array<{
        lesson: string;
        occurrences: number;
        confidence: number;
    }>;
}
/**
 * In-memory metrics store for tracking task outcomes
 */
interface TaskOutcome {
    taskId: string;
    timestamp: Date;
    phase: string;
    success: boolean;
    retries: number;
    failureType?: FailureType;
}
/**
 * Service for tracking and analyzing quality metrics
 */
export declare class MetricsService {
    private db;
    private taskOutcomes;
    private readonly maxOutcomes;
    constructor(db?: IFailureDB);
    /**
     * Set the failure database (for deferred initialization)
     */
    setFailureDB(db: IFailureDB): void;
    /**
     * Record a task phase outcome
     */
    recordOutcome(outcome: Omit<TaskOutcome, 'timestamp'>): void;
    /**
     * Get metrics snapshot for a time window
     */
    getSnapshot(window?: MetricsWindow): Promise<MetricsSnapshot>;
    /**
     * Get success rate for a specific phase
     */
    getPhaseSuccessRate(phase: string, window?: MetricsWindow): SuccessRate;
    /**
     * Get improvement trend for overall success rate
     */
    getImprovementTrend(): Promise<ImprovementTrend>;
    /**
     * Get most common failure patterns
     * Note: Returns empty if no DB available (patterns require analysis data)
     */
    getFailurePatterns(_limit?: number): Promise<Array<{
        pattern: string;
        count: number;
        suggestion: string;
    }>>;
    /**
     * Clear all recorded outcomes
     */
    clear(): void;
    /**
     * Get outcome count
     */
    getOutcomeCount(): number;
    private getWindowCutoff;
    private calculateSuccessRate;
    private calculatePhaseMetrics;
    private getFailureDistribution;
    private getRootCauseDistribution;
    private calculateTrends;
    private getTopLessons;
}
/**
 * Get the global metrics service instance
 */
export declare function getMetricsService(): MetricsService;
/**
 * Reset the metrics service (for testing)
 */
export declare function resetMetricsService(): void;
export {};
//# sourceMappingURL=metrics.service.d.ts.map