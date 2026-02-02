/**
 * Types Tests - Global Context Module
 */

import { describe, it, expect } from 'vitest';
import {
  DEFAULT_CONTEXT_CONFIG,
  isContextEntryType,
  createContextEntry,
  type ContextEntryType,
} from '../types.js';

describe('types', () => {
  describe('DEFAULT_CONTEXT_CONFIG', () => {
    it('should have enabled set to false by default', () => {
      expect(DEFAULT_CONTEXT_CONFIG.enabled).toBe(false);
    });

    it('should use memory provider by default', () => {
      expect(DEFAULT_CONTEXT_CONFIG.provider).toBe('memory');
    });

    it('should have reasonable retrieval defaults', () => {
      expect(DEFAULT_CONTEXT_CONFIG.retrieval.topK).toBe(8);
      expect(DEFAULT_CONTEXT_CONFIG.retrieval.similarityThreshold).toBe(0.7);
      expect(DEFAULT_CONTEXT_CONFIG.retrieval.recencyWeight).toBe(0.2);
    });

    it('should have reasonable ingestion defaults', () => {
      expect(DEFAULT_CONTEXT_CONFIG.ingestion.artifactTypes).toEqual([
        'architecture',
        'pattern',
        'style',
        'lesson',
      ]);
      expect(DEFAULT_CONTEXT_CONFIG.ingestion.autoArchive).toBe(true);
      expect(DEFAULT_CONTEXT_CONFIG.ingestion.maxAge).toBe(90);
    });
  });

  describe('isContextEntryType', () => {
    it('should return true for valid entry types', () => {
      const validTypes: ContextEntryType[] = [
        'architecture',
        'pattern',
        'style',
        'lesson',
        'anti-pattern',
      ];

      for (const type of validTypes) {
        expect(isContextEntryType(type)).toBe(true);
      }
    });

    it('should return false for invalid entry types', () => {
      expect(isContextEntryType('invalid')).toBe(false);
      expect(isContextEntryType('')).toBe(false);
      expect(isContextEntryType('ARCHITECTURE')).toBe(false);
    });
  });

  describe('createContextEntry', () => {
    it('should create an entry with required fields', () => {
      const entry = createContextEntry({
        type: 'pattern',
        content: 'Test pattern content',
      });

      expect(entry.type).toBe('pattern');
      expect(entry.content).toBe('Test pattern content');
      expect(entry.id).toBeDefined();
      expect(entry.createdAt).toBeInstanceOf(Date);
      expect(entry.source.timestamp).toBeInstanceOf(Date);
      expect(entry.relevance.intents).toEqual([]);
      expect(entry.relevance.filePatterns).toEqual([]);
      expect(entry.metadata).toEqual({});
    });

    it('should use provided values over defaults', () => {
      const now = new Date();
      const entry = createContextEntry({
        id: 'custom-id',
        type: 'architecture',
        content: 'Architecture decision',
        source: { taskId: 'task-123', phase: 'plan', timestamp: now },
        relevance: { intents: ['auth'], filePatterns: ['*.ts'] },
        metadata: { custom: 'value' },
        createdAt: now,
      });

      expect(entry.id).toBe('custom-id');
      expect(entry.source.taskId).toBe('task-123');
      expect(entry.source.phase).toBe('plan');
      expect(entry.relevance.intents).toEqual(['auth']);
      expect(entry.relevance.filePatterns).toEqual(['*.ts']);
      expect(entry.metadata).toEqual({ custom: 'value' });
      expect(entry.createdAt).toBe(now);
    });

    it('should support optional embedding', () => {
      const embedding = [0.1, 0.2, 0.3];
      const entry = createContextEntry({
        type: 'lesson',
        content: 'A lesson',
        embedding,
      });

      expect(entry.embedding).toEqual(embedding);
    });
  });
});
