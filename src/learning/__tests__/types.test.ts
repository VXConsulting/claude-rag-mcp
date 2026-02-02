/**
 * Learning Types Tests
 */

import { describe, it, expect } from 'vitest';
import {
  isFailureType,
  isRootCauseCategory,
  createFailureCase,
  createRootCauseAnalysis,
  DEFAULT_LEARNING_CONFIG,
} from '../types.js';
import type { FailureType, RootCauseCategory } from '../types.js';

describe('Learning Types', () => {
  describe('DEFAULT_LEARNING_CONFIG', () => {
    it('should have learning disabled by default', () => {
      expect(DEFAULT_LEARNING_CONFIG.enabled).toBe(false);
    });

    it('should have default failure DB config', () => {
      expect(DEFAULT_LEARNING_CONFIG.failureDB.dbPath).toBe('.dev-factory/failures.db');
      expect(DEFAULT_LEARNING_CONFIG.failureDB.maxFailures).toBe(1000);
      expect(DEFAULT_LEARNING_CONFIG.failureDB.retentionDays).toBe(90);
    });

    it('should have default processor config', () => {
      expect(DEFAULT_LEARNING_CONFIG.processor.processingInterval).toBe(60000);
      expect(DEFAULT_LEARNING_CONFIG.processor.batchSize).toBe(5);
      expect(DEFAULT_LEARNING_CONFIG.processor.minConfidenceForIngestion).toBe(0.7);
      expect(DEFAULT_LEARNING_CONFIG.processor.concurrency).toBe(2);
    });
  });

  describe('isFailureType', () => {
    it('should return true for valid failure types', () => {
      const validTypes: FailureType[] = [
        'test_failure',
        'review_rejection',
        'quality_gate_violation',
        'timeout',
        'agent_error',
        'other',
      ];

      for (const type of validTypes) {
        expect(isFailureType(type)).toBe(true);
      }
    });

    it('should return false for invalid failure types', () => {
      expect(isFailureType('invalid')).toBe(false);
      expect(isFailureType('')).toBe(false);
      expect(isFailureType('test')).toBe(false);
    });
  });

  describe('isRootCauseCategory', () => {
    it('should return true for valid root cause categories', () => {
      const validCategories: RootCauseCategory[] = [
        'specification_ambiguity',
        'missing_context',
        'incorrect_pattern',
        'tooling_limitation',
        'external_dependency',
        'timeout_resource',
        'data_edge_case',
        'other',
      ];

      for (const category of validCategories) {
        expect(isRootCauseCategory(category)).toBe(true);
      }
    });

    it('should return false for invalid categories', () => {
      expect(isRootCauseCategory('invalid')).toBe(false);
      expect(isRootCauseCategory('')).toBe(false);
      expect(isRootCauseCategory('timeout')).toBe(false);
    });
  });

  describe('createFailureCase', () => {
    it('should create a failure case with required fields', () => {
      const failure = createFailureCase({
        taskId: 'task-1',
        taskIntent: 'Implement feature X',
        phase: 'test',
        failureType: 'test_failure',
        failingAgent: 'test-runner',
        error: { message: 'Tests failed' },
        context: { previousOutputs: {} },
      });

      expect(failure.id).toBeDefined();
      expect(failure.taskId).toBe('task-1');
      expect(failure.taskIntent).toBe('Implement feature X');
      expect(failure.phase).toBe('test');
      expect(failure.failureType).toBe('test_failure');
      expect(failure.failingAgent).toBe('test-runner');
      expect(failure.error.message).toBe('Tests failed');
      expect(failure.analyzed).toBe(false);
      expect(failure.timestamp).toBeInstanceOf(Date);
    });

    it('should use provided optional fields', () => {
      const failure = createFailureCase({
        id: 'custom-id',
        taskId: 'task-1',
        taskIntent: 'Test intent',
        phase: 'code',
        failureType: 'agent_error',
        failingAgent: 'coder',
        error: { message: 'Error', stack: 'stack trace', code: 'E001' },
        context: {
          previousOutputs: { plan: 'Plan output' },
          agentFeedback: 'Feedback',
          files: ['src/file.ts'],
        },
        codeSnapshot: 'const x = 1;',
        resolution: { attempt: 1, success: false },
        analyzed: true,
        analysisId: 'analysis-1',
      });

      expect(failure.id).toBe('custom-id');
      expect(failure.error.stack).toBe('stack trace');
      expect(failure.codeSnapshot).toBe('const x = 1;');
      expect(failure.resolution?.attempt).toBe(1);
      expect(failure.analyzed).toBe(true);
      expect(failure.analysisId).toBe('analysis-1');
    });
  });

  describe('createRootCauseAnalysis', () => {
    it('should create an analysis with required fields', () => {
      const analysis = createRootCauseAnalysis({
        failureCaseId: 'failure-1',
        rootCauses: [
          {
            category: 'missing_context',
            description: 'Missing test fixtures',
            evidence: 'No mock data provided',
          },
        ],
        lesson: 'Always provide test fixtures',
        preventativeMeasure: 'Add fixture generation to plan phase',
        confidence: 0.85,
      });

      expect(analysis.id).toBeDefined();
      expect(analysis.failureCaseId).toBe('failure-1');
      expect(analysis.rootCauses).toHaveLength(1);
      expect(analysis.lesson).toBe('Always provide test fixtures');
      expect(analysis.confidence).toBe(0.85);
      expect(analysis.ingested).toBe(false);
      expect(analysis.relatedCases).toEqual([]);
      expect(analysis.analyzedAt).toBeInstanceOf(Date);
    });

    it('should use provided optional fields', () => {
      const analysis = createRootCauseAnalysis({
        id: 'custom-analysis-id',
        failureCaseId: 'failure-2',
        rootCauses: [],
        lesson: 'Lesson',
        preventativeMeasure: 'Measure',
        confidence: 0.9,
        relatedCases: ['failure-1', 'failure-3'],
        ingested: true,
        contextEntryIds: ['entry-1', 'entry-2'],
      });

      expect(analysis.id).toBe('custom-analysis-id');
      expect(analysis.relatedCases).toEqual(['failure-1', 'failure-3']);
      expect(analysis.ingested).toBe(true);
      expect(analysis.contextEntryIds).toEqual(['entry-1', 'entry-2']);
    });
  });
});
