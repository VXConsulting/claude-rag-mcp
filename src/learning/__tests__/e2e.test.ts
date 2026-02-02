/**
 * Learning Module E2E Tests - Dev Infrastructure
 *
 * End-to-end tests covering failure capture workflow:
 * - Failure capture and storage
 * - Resolution recording
 *
 * Note: RCI analysis tests removed in v2.0.0 (simplified to capture only)
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  resetLearningService,
  MemoryFailureDB,
  createFailureCase,
} from '../index.js';
import {
  GlobalContextService,
} from '../../context/index.js';

describe('Learning Module E2E', () => {
  let db: MemoryFailureDB;

  beforeEach(async () => {
    resetLearningService();
    GlobalContextService.resetInstance();
    db = new MemoryFailureDB();
    await db.initialize();
  });

  afterEach(async () => {
    await db.close();
    resetLearningService();
    GlobalContextService.resetInstance();
  });

  describe('Failure Capture', () => {
    it('should capture and store a failure case', async () => {
      const failure = createFailureCase({
        taskId: 'task-001',
        taskIntent: 'Implement user authentication',
        phase: 'code',
        failureType: 'test_failure',
        failingAgent: 'test-runner',
        error: {
          message: 'Test failed: Expected 200 but got 401',
          stack: 'Error at test.ts:42',
        },
        context: {
          previousOutputs: {
            design: 'Use JWT tokens for authentication',
          },
          files: ['src/auth/login.ts'],
        },
        codeSnapshot: 'export async function login() { throw new Error(); }',
      });

      await db.insertFailure(failure);

      const stored = await db.getFailure(failure.id);
      expect(stored).not.toBeNull();
      expect(stored!.taskIntent).toBe('Implement user authentication');
      expect(stored!.failureType).toBe('test_failure');
      expect(stored!.analyzed).toBe(false);
    });

    it('should retrieve unanalyzed failures for processing', async () => {
      // Insert multiple failures
      for (let i = 0; i < 5; i++) {
        await db.insertFailure(createFailureCase({
          taskId: `task-${i}`,
          taskIntent: `Task ${i}`,
          phase: 'code',
          failureType: 'test_failure',
          failingAgent: 'coder',
          error: { message: `Error ${i}` },
          context: { previousOutputs: {} },
          analyzed: i === 2, // Mark one as analyzed
        }));
      }

      const unanalyzed = await db.getUnanalyzedFailures(10);
      expect(unanalyzed).toHaveLength(4);
      expect(unanalyzed.every(f => !f.analyzed)).toBe(true);
    });

    it('should filter failures by type', async () => {
      await db.insertFailure(createFailureCase({
        taskId: 'task-1',
        taskIntent: 'Task 1',
        phase: 'code',
        failureType: 'test_failure',
        failingAgent: 'test-runner',
        error: { message: 'Test failed' },
        context: { previousOutputs: {} },
      }));

      await db.insertFailure(createFailureCase({
        taskId: 'task-2',
        taskIntent: 'Task 2',
        phase: 'review',
        failureType: 'review_rejection',
        failingAgent: 'reviewer',
        error: { message: 'Code review failed' },
        context: { previousOutputs: {} },
      }));

      const testFailures = await db.getFailuresByType('test_failure');
      expect(testFailures).toHaveLength(1);
      expect(testFailures[0].failureType).toBe('test_failure');

      const reviewFailures = await db.getFailuresByType('review_rejection');
      expect(reviewFailures).toHaveLength(1);
      expect(reviewFailures[0].failureType).toBe('review_rejection');
    });
  });

  describe('Resolution Recording', () => {
    it('should record resolution attempt on failure', async () => {
      const failure = createFailureCase({
        taskId: 'task-resolve',
        taskIntent: 'Task to resolve',
        phase: 'code',
        failureType: 'test_failure',
        failingAgent: 'coder',
        error: { message: 'Initial error' },
        context: { previousOutputs: {} },
      });
      await db.insertFailure(failure);

      // Simulate resolution
      await db.updateFailure(failure.id, {
        resolution: {
          attempt: 1,
          success: true,
          changes: 'Fixed the bug by adding null check',
        },
      });

      const updated = await db.getFailure(failure.id);
      expect(updated!.resolution).toBeDefined();
      expect(updated!.resolution!.attempt).toBe(1);
      expect(updated!.resolution!.success).toBe(true);
      expect(updated!.resolution!.changes).toContain('null check');
    });

    it('should track multiple resolution attempts', async () => {
      const failure = createFailureCase({
        taskId: 'task-multi-resolve',
        taskIntent: 'Difficult task',
        phase: 'code',
        failureType: 'test_failure',
        failingAgent: 'coder',
        error: { message: 'Complex error' },
        context: { previousOutputs: {} },
      });
      await db.insertFailure(failure);

      // First attempt - failed
      await db.updateFailure(failure.id, {
        resolution: {
          attempt: 1,
          success: false,
          changes: 'First fix attempt',
        },
      });

      let updated = await db.getFailure(failure.id);
      expect(updated!.resolution!.success).toBe(false);

      // Second attempt - success
      await db.updateFailure(failure.id, {
        resolution: {
          attempt: 2,
          success: true,
          changes: 'Complete refactor worked',
        },
      });

      updated = await db.getFailure(failure.id);
      expect(updated!.resolution!.attempt).toBe(2);
      expect(updated!.resolution!.success).toBe(true);
    });
  });
});
