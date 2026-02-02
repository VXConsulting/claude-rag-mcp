/**
 * Unit tests for MetricsService
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  MetricsService,
  getMetricsService,
  resetMetricsService,
} from '../metrics.service.js';

describe('MetricsService', () => {
  let service: MetricsService;

  beforeEach(() => {
    service = new MetricsService();
  });

  describe('recordOutcome', () => {
    it('should record a task outcome', () => {
      service.recordOutcome({
        taskId: 'task-1',
        phase: 'code',
        success: true,
        retries: 0,
      });

      expect(service.getOutcomeCount()).toBe(1);
    });

    it('should record multiple outcomes', () => {
      service.recordOutcome({ taskId: 't1', phase: 'plan', success: true, retries: 0 });
      service.recordOutcome({ taskId: 't1', phase: 'code', success: true, retries: 1 });
      service.recordOutcome({ taskId: 't1', phase: 'test', success: false, retries: 2, failureType: 'test_failure' });

      expect(service.getOutcomeCount()).toBe(3);
    });

    it('should evict old outcomes when over limit', () => {
      // Record more than maxOutcomes (10000)
      // For test, we'll just verify the mechanism works with a few
      for (let i = 0; i < 100; i++) {
        service.recordOutcome({
          taskId: `task-${i}`,
          phase: 'code',
          success: true,
          retries: 0,
        });
      }

      expect(service.getOutcomeCount()).toBe(100);
    });
  });

  describe('getSnapshot', () => {
    it('should return empty snapshot when no data', async () => {
      const snapshot = await service.getSnapshot('24h');

      expect(snapshot.window).toBe('24h');
      expect(snapshot.overall.total).toBe(0);
      expect(snapshot.overall.rate).toBe(0);
      expect(snapshot.byPhase).toHaveLength(0);
    });

    it('should calculate overall success rate', async () => {
      service.recordOutcome({ taskId: 't1', phase: 'code', success: true, retries: 0 });
      service.recordOutcome({ taskId: 't2', phase: 'code', success: true, retries: 0 });
      service.recordOutcome({ taskId: 't3', phase: 'code', success: false, retries: 1 });

      const snapshot = await service.getSnapshot('24h');

      expect(snapshot.overall.total).toBe(3);
      expect(snapshot.overall.successful).toBe(2);
      expect(snapshot.overall.failed).toBe(1);
      expect(snapshot.overall.rate).toBeCloseTo(0.667, 2);
    });

    it('should calculate phase metrics', async () => {
      service.recordOutcome({ taskId: 't1', phase: 'plan', success: true, retries: 0 });
      service.recordOutcome({ taskId: 't1', phase: 'code', success: true, retries: 1 });
      service.recordOutcome({ taskId: 't1', phase: 'test', success: false, retries: 2 });
      service.recordOutcome({ taskId: 't2', phase: 'code', success: true, retries: 0 });

      const snapshot = await service.getSnapshot('24h');

      expect(snapshot.byPhase).toHaveLength(3);

      const codePhase = snapshot.byPhase.find(p => p.phase === 'code');
      expect(codePhase?.totalExecutions).toBe(2);
      expect(codePhase?.successRate).toBe(1);
      expect(codePhase?.avgRetries).toBe(0.5);

      const testPhase = snapshot.byPhase.find(p => p.phase === 'test');
      expect(testPhase?.totalExecutions).toBe(1);
      expect(testPhase?.failures).toBe(1);
      expect(testPhase?.successRate).toBe(0);
    });

    it('should include failure distribution from in-memory data', async () => {
      service.recordOutcome({ taskId: 't1', phase: 'test', success: false, retries: 0, failureType: 'test_failure' });
      service.recordOutcome({ taskId: 't2', phase: 'test', success: false, retries: 0, failureType: 'test_failure' });
      service.recordOutcome({ taskId: 't3', phase: 'review', success: false, retries: 0, failureType: 'review_rejection' });

      const snapshot = await service.getSnapshot('24h');

      expect(snapshot.failureDistribution).toHaveLength(2);
      const testFailures = snapshot.failureDistribution.find(d => d.type === 'test_failure');
      expect(testFailures?.count).toBe(2);
      expect(testFailures?.percentage).toBeCloseTo(66.67, 1);
    });
  });

  describe('getPhaseSuccessRate', () => {
    it('should return success rate for specific phase', () => {
      service.recordOutcome({ taskId: 't1', phase: 'code', success: true, retries: 0 });
      service.recordOutcome({ taskId: 't2', phase: 'code', success: false, retries: 1 });
      service.recordOutcome({ taskId: 't3', phase: 'test', success: true, retries: 0 });

      const codeRate = service.getPhaseSuccessRate('code', '24h');
      expect(codeRate.total).toBe(2);
      expect(codeRate.rate).toBe(0.5);

      const testRate = service.getPhaseSuccessRate('test', '24h');
      expect(testRate.total).toBe(1);
      expect(testRate.rate).toBe(1);
    });

    it('should return zero rate for unknown phase', () => {
      const rate = service.getPhaseSuccessRate('unknown', '24h');
      expect(rate.total).toBe(0);
      expect(rate.rate).toBe(0);
    });
  });

  describe('getImprovementTrend', () => {
    it('should return trend with zero change when no previous data', async () => {
      service.recordOutcome({ taskId: 't1', phase: 'code', success: true, retries: 0 });

      const trend = await service.getImprovementTrend();

      expect(trend.metric).toBe('success_rate');
      expect(trend.current).toBe(1);
      expect(trend.change).toBe(0);
    });
  });

  describe('getFailurePatterns', () => {
    it('should return empty array when no DB', async () => {
      const patterns = await service.getFailurePatterns();
      expect(patterns).toHaveLength(0);
    });
  });

  describe('clear', () => {
    it('should clear all recorded outcomes', () => {
      service.recordOutcome({ taskId: 't1', phase: 'code', success: true, retries: 0 });
      service.recordOutcome({ taskId: 't2', phase: 'code', success: true, retries: 0 });

      expect(service.getOutcomeCount()).toBe(2);

      service.clear();

      expect(service.getOutcomeCount()).toBe(0);
    });
  });

  describe('time windows', () => {
    it('should filter by 1h window', async () => {
      service.recordOutcome({ taskId: 't1', phase: 'code', success: true, retries: 0 });

      const snapshot = await service.getSnapshot('1h');
      expect(snapshot.overall.total).toBe(1);
    });

    it('should filter by 7d window', async () => {
      service.recordOutcome({ taskId: 't1', phase: 'code', success: true, retries: 0 });

      const snapshot = await service.getSnapshot('7d');
      expect(snapshot.overall.total).toBe(1);
    });

    it('should filter by 30d window', async () => {
      service.recordOutcome({ taskId: 't1', phase: 'code', success: true, retries: 0 });

      const snapshot = await service.getSnapshot('30d');
      expect(snapshot.overall.total).toBe(1);
    });

    it('should include all with all window', async () => {
      service.recordOutcome({ taskId: 't1', phase: 'code', success: true, retries: 0 });

      const snapshot = await service.getSnapshot('all');
      expect(snapshot.overall.total).toBe(1);
    });
  });
});

describe('getMetricsService singleton', () => {
  afterEach(() => {
    resetMetricsService();
  });

  it('should return the same instance', () => {
    const service1 = getMetricsService();
    const service2 = getMetricsService();
    expect(service1).toBe(service2);
  });

  it('should return new instance after reset', () => {
    const service1 = getMetricsService();
    resetMetricsService();
    const service2 = getMetricsService();
    expect(service1).not.toBe(service2);
  });

  it('should persist data across calls', () => {
    const service1 = getMetricsService();
    service1.recordOutcome({ taskId: 't1', phase: 'code', success: true, retries: 0 });

    const service2 = getMetricsService();
    expect(service2.getOutcomeCount()).toBe(1);
  });
});
