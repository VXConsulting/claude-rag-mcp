/**
 * Tests for Learning MCP Tools
 *
 * Simplified in v2.0.0: RCI analysis tools removed
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  createLearningTools,
  handleLearningTool,
  LEARNING_TOOL_NAMES,
} from '../learning-tools.js';
import {
  getLearningService,
  resetLearningService,
  createFailureCase,
} from '../../learning/index.js';

describe('Learning MCP Tools', () => {
  describe('createLearningTools', () => {
    it('should create all learning tool definitions', () => {
      const tools = createLearningTools();

      expect(tools).toHaveLength(LEARNING_TOOL_NAMES.length);
      expect(tools.map(t => t.name)).toEqual([
        'learning_status',
        'learning_list_failures',
        'learning_get_failure',
        'learning_prune',
      ]);
    });

    it('should have proper input schemas', () => {
      const tools = createLearningTools();

      // learning_status has no required params
      const statusTool = tools.find(t => t.name === 'learning_status');
      expect(statusTool?.inputSchema.type).toBe('object');

      // learning_get_failure requires id
      const getFailureTool = tools.find(t => t.name === 'learning_get_failure');
      expect(getFailureTool?.inputSchema.required).toContain('id');

      // learning_list_failures has optional filters
      const listFailuresTool = tools.find(t => t.name === 'learning_list_failures');
      expect(listFailuresTool?.inputSchema.properties).toHaveProperty('type');
      expect(listFailuresTool?.inputSchema.properties).toHaveProperty('taskId');
    });
  });

  describe('handleLearningTool (disabled)', () => {
    beforeEach(() => {
      resetLearningService();
    });

    afterEach(() => {
      resetLearningService();
    });

    it('should return error when learning is disabled', async () => {
      // Service is disabled by default
      getLearningService({ enabled: false });

      const result = await handleLearningTool('learning_status', {});

      expect(result.isError).toBe(true);
      expect(result.content[0]).toHaveProperty('text');
      expect((result.content[0] as { text: string }).text).toContain('not enabled');
    });
  });

  describe('handleLearningTool (enabled)', () => {
    beforeEach(async () => {
      resetLearningService();
      const service = getLearningService({ enabled: true });
      await service.initialize();
    });

    afterEach(async () => {
      const service = getLearningService();
      await service.shutdown();
      resetLearningService();
    });

    describe('learning_status', () => {
      it('should return status information', async () => {
        const result = await handleLearningTool('learning_status', {});

        expect(result.isError).toBeUndefined();
        expect(result.content).toHaveLength(2);

        const text = (result.content[0] as { text: string }).text;
        expect(text).toContain('Learning Module Status');
        expect(text).toContain('Enabled:** Yes');
        expect(text).toContain('Total Failures:**');

        const metadata = JSON.parse((result.content[1] as { text: string }).text);
        expect(metadata).toHaveProperty('stats');
        expect(metadata).toHaveProperty('config');
      });
    });

    describe('learning_list_failures', () => {
      it('should return empty list when no failures', async () => {
        const result = await handleLearningTool('learning_list_failures', {});

        expect(result.isError).toBeUndefined();
        expect((result.content[0] as { text: string }).text).toContain('No failures found');
      });

      it('should list failures when present', async () => {
        const service = getLearningService();
        const db = service.getDB()!;

        // Insert a test failure
        const failure = createFailureCase({
          taskId: 'task-1',
          taskIntent: 'Test task',
          phase: 'code',
          failureType: 'test_failure',
          failingAgent: 'coder',
          error: { message: 'Test failed' },
          context: { previousOutputs: {} },
        });
        await db.insertFailure(failure);

        const result = await handleLearningTool('learning_list_failures', {});

        expect(result.isError).toBeUndefined();
        const text = (result.content[0] as { text: string }).text;
        expect(text).toContain('Failures (1)');
        expect(text).toContain('test_failure');
      });

      it('should filter by type', async () => {
        const service = getLearningService();
        const db = service.getDB()!;

        await db.insertFailure(createFailureCase({
          taskId: 'task-1',
          taskIntent: 'Test',
          phase: 'code',
          failureType: 'test_failure',
          failingAgent: 'coder',
          error: { message: 'Test failed' },
          context: { previousOutputs: {} },
        }));

        await db.insertFailure(createFailureCase({
          taskId: 'task-2',
          taskIntent: 'Test 2',
          phase: 'review',
          failureType: 'review_rejection',
          failingAgent: 'reviewer',
          error: { message: 'Review failed' },
          context: { previousOutputs: {} },
        }));

        const result = await handleLearningTool('learning_list_failures', {
          type: 'test_failure',
        });

        const text = (result.content[0] as { text: string }).text;
        expect(text).toContain('test_failure');
        expect(text).not.toContain('review_rejection');
      });
    });

    describe('learning_get_failure', () => {
      it('should require id parameter', async () => {
        const result = await handleLearningTool('learning_get_failure', {});

        expect(result.isError).toBe(true);
        expect((result.content[0] as { text: string }).text).toContain('requires an "id"');
      });

      it('should return error for non-existent failure', async () => {
        const result = await handleLearningTool('learning_get_failure', {
          id: 'non-existent',
        });

        expect(result.isError).toBe(true);
        expect((result.content[0] as { text: string }).text).toContain('not found');
      });

      it('should return failure details', async () => {
        const service = getLearningService();
        const db = service.getDB()!;

        const failure = createFailureCase({
          taskId: 'task-1',
          taskIntent: 'Test task with details',
          phase: 'code',
          failureType: 'test_failure',
          failingAgent: 'coder',
          error: { message: 'Detailed error', stack: 'Error stack trace' },
          context: { previousOutputs: {} },
          codeSnapshot: 'const x = 1;',
        });
        await db.insertFailure(failure);

        const result = await handleLearningTool('learning_get_failure', {
          id: failure.id,
        });

        expect(result.isError).toBeUndefined();
        const text = (result.content[0] as { text: string }).text;
        expect(text).toContain('Failure Details');
        expect(text).toContain('Detailed error');
        expect(text).toContain('Error stack trace');
        expect(text).toContain('const x = 1');
      });
    });

    describe('learning_prune', () => {
      it('should prune old failures', async () => {
        const result = await handleLearningTool('learning_prune', {
          retentionDays: 0,
        });

        expect(result.isError).toBeUndefined();
        const text = (result.content[0] as { text: string }).text;
        expect(text).toContain('Pruned');
      });
    });

    describe('unknown tool', () => {
      it('should return error for unknown tool', async () => {
        const result = await handleLearningTool('learning_unknown', {});

        expect(result.isError).toBe(true);
        expect((result.content[0] as { text: string }).text).toContain('Unknown learning tool');
      });
    });
  });
});
