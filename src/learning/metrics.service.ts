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
  rate: number; // 0-1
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
  change: number; // Percentage change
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
export class MetricsService {
  private db: IFailureDB | null = null;
  private taskOutcomes: TaskOutcome[] = [];
  private readonly maxOutcomes = 10000;

  constructor(db?: IFailureDB) {
    this.db = db ?? null;
  }

  /**
   * Set the failure database (for deferred initialization)
   */
  setFailureDB(db: IFailureDB): void {
    this.db = db;
  }

  /**
   * Record a task phase outcome
   */
  recordOutcome(outcome: Omit<TaskOutcome, 'timestamp'>): void {
    this.taskOutcomes.push({
      ...outcome,
      timestamp: new Date(),
    });

    // Evict old outcomes if over limit
    if (this.taskOutcomes.length > this.maxOutcomes) {
      this.taskOutcomes = this.taskOutcomes.slice(-this.maxOutcomes);
    }
  }

  /**
   * Get metrics snapshot for a time window
   */
  async getSnapshot(window: MetricsWindow = '24h'): Promise<MetricsSnapshot> {
    const cutoff = this.getWindowCutoff(window);
    const outcomes = this.taskOutcomes.filter(o => o.timestamp >= cutoff);

    // Calculate overall success rate
    const overall = this.calculateSuccessRate(outcomes);

    // Calculate by phase
    const byPhase = this.calculatePhaseMetrics(outcomes);

    // Get failure distribution from DB if available
    const failureDistribution = await this.getFailureDistribution(cutoff);

    // Get root cause distribution from DB if available
    const rootCauseDistribution = await this.getRootCauseDistribution(cutoff);

    // Calculate trends
    const trends = await this.calculateTrends(window);

    // Get top lessons
    const topLessons = await this.getTopLessons(cutoff);

    return {
      window,
      generatedAt: new Date(),
      overall,
      byPhase,
      failureDistribution,
      rootCauseDistribution,
      trends,
      topLessons,
    };
  }

  /**
   * Get success rate for a specific phase
   */
  getPhaseSuccessRate(phase: string, window: MetricsWindow = '24h'): SuccessRate {
    const cutoff = this.getWindowCutoff(window);
    const outcomes = this.taskOutcomes.filter(
      o => o.timestamp >= cutoff && o.phase === phase,
    );
    return this.calculateSuccessRate(outcomes);
  }

  /**
   * Get improvement trend for overall success rate
   */
  async getImprovementTrend(): Promise<ImprovementTrend> {
    // Compare last 7 days vs previous 7 days
    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    const currentOutcomes = this.taskOutcomes.filter(
      o => o.timestamp >= oneWeekAgo,
    );
    const previousOutcomes = this.taskOutcomes.filter(
      o => o.timestamp >= twoWeeksAgo && o.timestamp < oneWeekAgo,
    );

    const currentRate = this.calculateSuccessRate(currentOutcomes);
    const previousRate = this.calculateSuccessRate(previousOutcomes);

    const change = previousRate.rate > 0
      ? ((currentRate.rate - previousRate.rate) / previousRate.rate) * 100
      : 0;

    return {
      metric: 'success_rate',
      current: currentRate.rate,
      previous: previousRate.rate,
      change,
      improving: change > 0,
    };
  }

  /**
   * Get most common failure patterns
   * Note: Returns empty if no DB available (patterns require analysis data)
   */
  async getFailurePatterns(
    _limit = 5,
  ): Promise<Array<{ pattern: string; count: number; suggestion: string }>> {
    // Pattern analysis requires iterating over analyses, which isn't supported
    // by the current IFailureDB interface. Would need getAnalyses() method.
    // For now, return empty and rely on in-memory tracking.
    return [];
  }

  /**
   * Clear all recorded outcomes
   */
  clear(): void {
    this.taskOutcomes = [];
  }

  /**
   * Get outcome count
   */
  getOutcomeCount(): number {
    return this.taskOutcomes.length;
  }

  // Private helpers

  private getWindowCutoff(window: MetricsWindow): Date {
    const now = new Date();
    switch (window) {
      case '1h':
        return new Date(now.getTime() - 60 * 60 * 1000);
      case '24h':
        return new Date(now.getTime() - 24 * 60 * 60 * 1000);
      case '7d':
        return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      case '30d':
        return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      case 'all':
        return new Date(0);
    }
  }

  private calculateSuccessRate(outcomes: TaskOutcome[]): SuccessRate {
    const total = outcomes.length;
    const successful = outcomes.filter(o => o.success).length;
    const failed = total - successful;
    const rate = total > 0 ? successful / total : 0;

    return { total, successful, failed, rate };
  }

  private calculatePhaseMetrics(outcomes: TaskOutcome[]): PhaseMetrics[] {
    const phaseMap = new Map<string, TaskOutcome[]>();

    for (const outcome of outcomes) {
      const existing = phaseMap.get(outcome.phase) ?? [];
      existing.push(outcome);
      phaseMap.set(outcome.phase, existing);
    }

    return Array.from(phaseMap.entries()).map(([phase, phaseOutcomes]) => {
      const failures = phaseOutcomes.filter(o => !o.success).length;
      const totalRetries = phaseOutcomes.reduce((sum, o) => sum + o.retries, 0);

      return {
        phase,
        totalExecutions: phaseOutcomes.length,
        failures,
        successRate: phaseOutcomes.length > 0
          ? (phaseOutcomes.length - failures) / phaseOutcomes.length
          : 0,
        avgRetries: phaseOutcomes.length > 0
          ? totalRetries / phaseOutcomes.length
          : 0,
      };
    });
  }

  private async getFailureDistribution(cutoff: Date): Promise<FailureDistribution[]> {
    // Use in-memory data (IFailureDB doesn't have getFailures with filters)
    const failureTypes = new Map<FailureType, number>();
    const failures = this.taskOutcomes.filter(
      o => !o.success && o.timestamp >= cutoff && o.failureType,
    );

    for (const f of failures) {
      if (f.failureType) {
        failureTypes.set(f.failureType, (failureTypes.get(f.failureType) ?? 0) + 1);
      }
    }

    const total = failures.length;
    return Array.from(failureTypes.entries())
      .map(([type, count]) => ({
        type,
        count,
        percentage: total > 0 ? (count / total) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }

  private async getRootCauseDistribution(_cutoff: Date): Promise<RootCauseDistribution[]> {
    // Root cause distribution requires iterating over analyses,
    // which isn't supported by the current IFailureDB interface.
    // Would need getAnalyses() method with filters.
    return [];
  }

  private async calculateTrends(window: MetricsWindow): Promise<ImprovementTrend[]> {
    const trends: ImprovementTrend[] = [];

    // Success rate trend
    const successTrend = await this.getImprovementTrend();
    trends.push(successTrend);

    // Failure count trend
    const currentCutoff = this.getWindowCutoff(window);
    const previousCutoff = new Date(
      currentCutoff.getTime() - (Date.now() - currentCutoff.getTime()),
    );

    const currentFailures = this.taskOutcomes.filter(
      o => !o.success && o.timestamp >= currentCutoff,
    ).length;
    const previousFailures = this.taskOutcomes.filter(
      o => !o.success && o.timestamp >= previousCutoff && o.timestamp < currentCutoff,
    ).length;

    const failureChange = previousFailures > 0
      ? ((currentFailures - previousFailures) / previousFailures) * 100
      : 0;

    trends.push({
      metric: 'failure_count',
      current: currentFailures,
      previous: previousFailures,
      change: failureChange,
      improving: failureChange < 0, // Fewer failures = improving
    });

    return trends;
  }

  private async getTopLessons(
    _cutoff: Date,
  ): Promise<Array<{ lesson: string; occurrences: number; confidence: number }>> {
    // Top lessons require iterating over analyses,
    // which isn't supported by the current IFailureDB interface.
    // Would need getAnalyses() method with filters.
    return [];
  }
}

// Singleton instance
let metricsServiceInstance: MetricsService | null = null;

/**
 * Get the global metrics service instance
 */
export function getMetricsService(): MetricsService {
  if (!metricsServiceInstance) {
    metricsServiceInstance = new MetricsService();
  }
  return metricsServiceInstance;
}

/**
 * Reset the metrics service (for testing)
 */
export function resetMetricsService(): void {
  metricsServiceInstance = null;
}
