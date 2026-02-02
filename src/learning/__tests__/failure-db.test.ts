/**
 * Failure Database Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { MemoryFailureDB, type IFailureDB } from '../failure-db.js';
import { createFailureCase, createRootCauseAnalysis } from '../types.js';

describe('MemoryFailureDB', () => {
  let db: IFailureDB;

  beforeEach(async () => {
    db = new MemoryFailureDB();
    await db.initialize();
  });

  afterEach(async () => {
    await db.close();
  });

  describe('Failure Operations', () => {
    it('should insert and retrieve a failure', async () => {
      const failure = createFailureCase({
        taskId: 'task-1',
        taskIntent: 'Test intent',
        phase: 'test',
        failureType: 'test_failure',
        failingAgent: 'test-runner',
        error: { message: 'Tests failed' },
        context: { previousOutputs: {} },
      });

      await db.insertFailure(failure);
      const retrieved = await db.getFailure(failure.id);

      expect(retrieved).not.toBeNull();
      expect(retrieved?.id).toBe(failure.id);
      expect(retrieved?.taskId).toBe('task-1');
      expect(retrieved?.failureType).toBe('test_failure');
    });

    it('should return null for non-existent failure', async () => {
      const retrieved = await db.getFailure('non-existent');
      expect(retrieved).toBeNull();
    });

    it('should update a failure', async () => {
      const failure = createFailureCase({
        taskId: 'task-1',
        taskIntent: 'Test',
        phase: 'test',
        failureType: 'test_failure',
        failingAgent: 'test-runner',
        error: { message: 'Error' },
        context: { previousOutputs: {} },
      });

      await db.insertFailure(failure);
      await db.updateFailure(failure.id, {
        analyzed: true,
        analysisId: 'analysis-1',
        resolution: { attempt: 1, success: true },
      });

      const updated = await db.getFailure(failure.id);
      expect(updated?.analyzed).toBe(true);
      expect(updated?.analysisId).toBe('analysis-1');
      expect(updated?.resolution?.success).toBe(true);
    });

    it('should get unanalyzed failures', async () => {
      const failure1 = createFailureCase({
        taskId: 'task-1',
        taskIntent: 'Test 1',
        phase: 'test',
        failureType: 'test_failure',
        failingAgent: 'test-runner',
        error: { message: 'Error 1' },
        context: { previousOutputs: {} },
        analyzed: false,
      });

      const failure2 = createFailureCase({
        taskId: 'task-2',
        taskIntent: 'Test 2',
        phase: 'test',
        failureType: 'test_failure',
        failingAgent: 'test-runner',
        error: { message: 'Error 2' },
        context: { previousOutputs: {} },
        analyzed: true,
      });

      await db.insertFailure(failure1);
      await db.insertFailure(failure2);

      const unanalyzed = await db.getUnanalyzedFailures(10);
      expect(unanalyzed).toHaveLength(1);
      expect(unanalyzed[0].id).toBe(failure1.id);
    });

    it('should respect limit in getUnanalyzedFailures', async () => {
      for (let i = 0; i < 5; i++) {
        const failure = createFailureCase({
          taskId: `task-${i}`,
          taskIntent: `Test ${i}`,
          phase: 'test',
          failureType: 'test_failure',
          failingAgent: 'test-runner',
          error: { message: `Error ${i}` },
          context: { previousOutputs: {} },
        });
        await db.insertFailure(failure);
      }

      const limited = await db.getUnanalyzedFailures(3);
      expect(limited).toHaveLength(3);
    });

    it('should get failures by task ID', async () => {
      const failure1 = createFailureCase({
        taskId: 'task-1',
        taskIntent: 'Test',
        phase: 'test',
        failureType: 'test_failure',
        failingAgent: 'test-runner',
        error: { message: 'Error' },
        context: { previousOutputs: {} },
      });

      const failure2 = createFailureCase({
        taskId: 'task-1',
        taskIntent: 'Test',
        phase: 'code',
        failureType: 'agent_error',
        failingAgent: 'coder',
        error: { message: 'Error' },
        context: { previousOutputs: {} },
      });

      const failure3 = createFailureCase({
        taskId: 'task-2',
        taskIntent: 'Other',
        phase: 'test',
        failureType: 'test_failure',
        failingAgent: 'test-runner',
        error: { message: 'Error' },
        context: { previousOutputs: {} },
      });

      await db.insertFailure(failure1);
      await db.insertFailure(failure2);
      await db.insertFailure(failure3);

      const task1Failures = await db.getFailuresByTaskId('task-1');
      expect(task1Failures).toHaveLength(2);
    });

    it('should get failures by type', async () => {
      const failure1 = createFailureCase({
        taskId: 'task-1',
        taskIntent: 'Test',
        phase: 'test',
        failureType: 'test_failure',
        failingAgent: 'test-runner',
        error: { message: 'Error' },
        context: { previousOutputs: {} },
      });

      const failure2 = createFailureCase({
        taskId: 'task-2',
        taskIntent: 'Test',
        phase: 'review',
        failureType: 'review_rejection',
        failingAgent: 'reviewer',
        error: { message: 'Error' },
        context: { previousOutputs: {} },
      });

      await db.insertFailure(failure1);
      await db.insertFailure(failure2);

      const testFailures = await db.getFailuresByType('test_failure');
      expect(testFailures).toHaveLength(1);
      expect(testFailures[0].failureType).toBe('test_failure');
    });

    it('should prune old failures', async () => {
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 100);

      const oldFailure = createFailureCase({
        taskId: 'old-task',
        taskIntent: 'Old test',
        phase: 'test',
        failureType: 'test_failure',
        failingAgent: 'test-runner',
        error: { message: 'Error' },
        context: { previousOutputs: {} },
        timestamp: oldDate,
      });

      const newFailure = createFailureCase({
        taskId: 'new-task',
        taskIntent: 'New test',
        phase: 'test',
        failureType: 'test_failure',
        failingAgent: 'test-runner',
        error: { message: 'Error' },
        context: { previousOutputs: {} },
      });

      await db.insertFailure(oldFailure);
      await db.insertFailure(newFailure);

      const pruned = await db.pruneOldFailures(90);
      expect(pruned).toBe(1);

      const remaining = await db.getFailureCount();
      expect(remaining).toBe(1);
    });

    it('should get failure count', async () => {
      expect(await db.getFailureCount()).toBe(0);

      await db.insertFailure(createFailureCase({
        taskId: 'task-1',
        taskIntent: 'Test',
        phase: 'test',
        failureType: 'test_failure',
        failingAgent: 'test-runner',
        error: { message: 'Error' },
        context: { previousOutputs: {} },
      }));

      expect(await db.getFailureCount()).toBe(1);
    });
  });

  describe('Analysis Operations', () => {
    it('should insert and retrieve an analysis', async () => {
      const analysis = createRootCauseAnalysis({
        failureCaseId: 'failure-1',
        rootCauses: [
          {
            category: 'missing_context',
            description: 'Missing fixtures',
            evidence: 'No mock data',
          },
        ],
        lesson: 'Add fixtures',
        preventativeMeasure: 'Generate fixtures in plan phase',
        confidence: 0.85,
      });

      await db.insertAnalysis(analysis);
      const retrieved = await db.getAnalysis(analysis.id);

      expect(retrieved).not.toBeNull();
      expect(retrieved?.id).toBe(analysis.id);
      expect(retrieved?.failureCaseId).toBe('failure-1');
      expect(retrieved?.confidence).toBe(0.85);
    });

    it('should get analysis by failure ID', async () => {
      const analysis = createRootCauseAnalysis({
        failureCaseId: 'failure-123',
        rootCauses: [],
        lesson: 'Lesson',
        preventativeMeasure: 'Measure',
        confidence: 0.7,
      });

      await db.insertAnalysis(analysis);

      const retrieved = await db.getAnalysisByFailureId('failure-123');
      expect(retrieved?.id).toBe(analysis.id);

      const notFound = await db.getAnalysisByFailureId('non-existent');
      expect(notFound).toBeNull();
    });

    it('should update an analysis', async () => {
      const analysis = createRootCauseAnalysis({
        failureCaseId: 'failure-1',
        rootCauses: [],
        lesson: 'Lesson',
        preventativeMeasure: 'Measure',
        confidence: 0.8,
      });

      await db.insertAnalysis(analysis);
      await db.updateAnalysis(analysis.id, {
        ingested: true,
        contextEntryIds: ['entry-1', 'entry-2'],
      });

      const updated = await db.getAnalysis(analysis.id);
      expect(updated?.ingested).toBe(true);
      expect(updated?.contextEntryIds).toEqual(['entry-1', 'entry-2']);
    });

    it('should get uningested analyses above confidence threshold', async () => {
      const highConfidence = createRootCauseAnalysis({
        failureCaseId: 'failure-1',
        rootCauses: [],
        lesson: 'High confidence',
        preventativeMeasure: 'Measure',
        confidence: 0.9,
      });

      const lowConfidence = createRootCauseAnalysis({
        failureCaseId: 'failure-2',
        rootCauses: [],
        lesson: 'Low confidence',
        preventativeMeasure: 'Measure',
        confidence: 0.5,
      });

      const alreadyIngested = createRootCauseAnalysis({
        failureCaseId: 'failure-3',
        rootCauses: [],
        lesson: 'Already ingested',
        preventativeMeasure: 'Measure',
        confidence: 0.95,
        ingested: true,
      });

      await db.insertAnalysis(highConfidence);
      await db.insertAnalysis(lowConfidence);
      await db.insertAnalysis(alreadyIngested);

      const uningested = await db.getUningestedAnalyses(0.7);
      expect(uningested).toHaveLength(1);
      expect(uningested[0].id).toBe(highConfidence.id);
    });
  });

  describe('Data Isolation', () => {
    it('should return copies of data, not references', async () => {
      const failure = createFailureCase({
        taskId: 'task-1',
        taskIntent: 'Test',
        phase: 'test',
        failureType: 'test_failure',
        failingAgent: 'test-runner',
        error: { message: 'Error' },
        context: { previousOutputs: {} },
      });

      await db.insertFailure(failure);

      const retrieved1 = await db.getFailure(failure.id);
      const retrieved2 = await db.getFailure(failure.id);

      expect(retrieved1).not.toBe(retrieved2);

      // Mutating one should not affect the other
      retrieved1!.taskIntent = 'Modified';
      expect(retrieved2?.taskIntent).toBe('Test');
    });
  });
});
