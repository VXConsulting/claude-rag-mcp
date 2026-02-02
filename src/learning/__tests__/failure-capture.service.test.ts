/**
 * Failure Capture Service Tests
 *
 * Simplified in v2.0.0: tests for generic failure capture without orchestrator dependency.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { FailureCaptureService, type FailureCaptureInput } from '../failure-capture.service.js';
import { MemoryFailureDB } from '../failure-db.js';

describe('FailureCaptureService', () => {
  let db: MemoryFailureDB;
  let service: FailureCaptureService;

  beforeEach(async () => {
    db = new MemoryFailureDB();
    await db.initialize();
    service = new FailureCaptureService(db);
  });

  afterEach(async () => {
    await db.close();
  });

  function createMockInput(overrides?: Partial<FailureCaptureInput>): FailureCaptureInput {
    return {
      taskId: 'task-123',
      taskIntent: 'Implement user authentication',
      phase: 'test',
      failureType: 'test_failure',
      failingAgent: 'test-runner',
      error: {
        message: 'Tests failed with 3 errors',
        stack: 'Error at test.ts:42',
      },
      context: {
        previousOutputs: {},
        files: ['src/auth.ts'],
      },
      ...overrides,
    };
  }

  describe('captureFailure', () => {
    it('should capture a failure and return the ID', async () => {
      const input = createMockInput();

      const failureId = await service.captureFailure(input);

      expect(failureId).toBeDefined();
      expect(typeof failureId).toBe('string');

      const failure = await db.getFailure(failureId!);
      expect(failure).not.toBeNull();
      expect(failure?.taskId).toBe('task-123');
      expect(failure?.taskIntent).toBe('Implement user authentication');
      expect(failure?.phase).toBe('test');
    });

    it('should capture error details', async () => {
      const input = createMockInput({
        error: {
          message: 'Connection timeout',
          stack: 'Stack trace here',
          code: 'ETIMEOUT',
        },
      });

      const failureId = await service.captureFailure(input);
      const failure = await db.getFailure(failureId!);

      expect(failure?.error.message).toBe('Connection timeout');
      expect(failure?.error.stack).toBe('Stack trace here');
      expect(failure?.error.code).toBe('ETIMEOUT');
    });

    it('should capture code snapshot', async () => {
      const input = createMockInput({
        codeSnapshot: 'export function authenticate() { /* ... */ }',
      });

      const failureId = await service.captureFailure(input);
      const failure = await db.getFailure(failureId!);

      expect(failure?.codeSnapshot).toContain('authenticate');
    });

    it('should capture file paths from context', async () => {
      const input = createMockInput({
        context: {
          previousOutputs: {},
          files: ['src/auth.test.ts', 'src/auth.ts'],
        },
      });

      const failureId = await service.captureFailure(input);
      const failure = await db.getFailure(failureId!);

      expect(failure?.context.files).toContain('src/auth.test.ts');
      expect(failure?.context.files).toContain('src/auth.ts');
    });

    it('should capture previous outputs from context', async () => {
      const input = createMockInput({
        context: {
          previousOutputs: {
            plan: 'Design for authentication module',
            code: 'Implemented auth functions',
          },
        },
      });

      const failureId = await service.captureFailure(input);
      const failure = await db.getFailure(failureId!);

      expect(failure?.context.previousOutputs.plan).toContain('authentication module');
      expect(failure?.context.previousOutputs.code).toContain('auth functions');
    });

    it('should capture agent feedback from context', async () => {
      const input = createMockInput({
        context: {
          previousOutputs: {},
          agentFeedback: 'Found 3 failing tests in auth module',
        },
      });

      const failureId = await service.captureFailure(input);
      const failure = await db.getFailure(failureId!);

      expect(failure?.context.agentFeedback).toContain('3 failing tests');
    });

    it('should handle database errors gracefully', async () => {
      const brokenDb = new MemoryFailureDB();
      vi.spyOn(brokenDb, 'insertFailure').mockRejectedValue(new Error('DB error'));

      const brokenService = new FailureCaptureService(brokenDb);
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const failureId = await brokenService.captureFailure(createMockInput());

      expect(failureId).toBeNull();
      expect(consoleSpy).toHaveBeenCalled();

      consoleSpy.mockRestore();
    });

    it('should handle missing context gracefully', async () => {
      const input = createMockInput();
      delete input.context;

      const failureId = await service.captureFailure(input);
      const failure = await db.getFailure(failureId!);

      expect(failure?.context.previousOutputs).toEqual({});
    });
  });

  describe('recordResolution', () => {
    it('should record a successful resolution', async () => {
      const input = createMockInput();
      const failureId = await service.captureFailure(input);

      await service.recordResolution(failureId!, true, 'Fixed the failing test');

      const failure = await db.getFailure(failureId!);
      expect(failure?.resolution?.success).toBe(true);
      expect(failure?.resolution?.attempt).toBe(1);
      expect(failure?.resolution?.changes).toBe('Fixed the failing test');
    });

    it('should increment attempt counter on multiple resolutions', async () => {
      const input = createMockInput();
      const failureId = await service.captureFailure(input);

      await service.recordResolution(failureId!, false, 'First attempt');
      let failure = await db.getFailure(failureId!);
      expect(failure?.resolution?.attempt).toBe(1);

      await service.recordResolution(failureId!, true, 'Second attempt');
      failure = await db.getFailure(failureId!);
      expect(failure?.resolution?.attempt).toBe(2);
      expect(failure?.resolution?.success).toBe(true);
    });

    it('should handle non-existent failure gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      await service.recordResolution('non-existent-id', true);

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe('getDB', () => {
    it('should return the database instance', () => {
      expect(service.getDB()).toBe(db);
    });
  });
});
