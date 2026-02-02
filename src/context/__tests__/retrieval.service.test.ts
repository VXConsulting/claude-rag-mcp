/**
 * Retrieval Service Tests - Global Context Module
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { RetrievalService } from '../retrieval.service.js';
import { MemoryContextStore } from '../context-store.js';
import { LocalEmbeddingProvider } from '../embedding-provider.js';
import { createContextEntry, type ContextEntry } from '../types.js';

describe('RetrievalService', () => {
  let store: MemoryContextStore;
  let embeddingProvider: LocalEmbeddingProvider;
  let service: RetrievalService;

  beforeEach(async () => {
    store = new MemoryContextStore();
    await store.initialize();
    embeddingProvider = new LocalEmbeddingProvider(64);
    service = new RetrievalService({
      store,
      embeddingProvider,
      config: {
        topK: 5,
        similarityThreshold: 0.3, // Lower threshold for testing
        recencyWeight: 0.2,
      },
    });
  });

  afterEach(async () => {
    await store.close();
  });

  async function addEntryWithEmbedding(entry: ContextEntry): Promise<void> {
    const embedding = await embeddingProvider.embed(entry.content);
    await store.add([{ ...entry, embedding }]);
  }

  describe('retrieve', () => {
    it('should return empty array when store is empty', async () => {
      const results = await service.retrieve({ intent: 'test query' });
      expect(results).toEqual([]);
    });

    it('should retrieve relevant entries', async () => {
      const entry = createContextEntry({
        type: 'pattern',
        content: 'Authentication pattern using JWT tokens',
      });
      await addEntryWithEmbedding(entry);

      const results = await service.retrieve({ intent: 'authentication jwt' });

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].entry.content).toBe(entry.content);
      expect(results[0].score).toBeGreaterThan(0);
    });

    it('should respect topK limit', async () => {
      // Add 10 entries
      for (let i = 0; i < 10; i++) {
        const entry = createContextEntry({
          type: 'pattern',
          content: `Pattern number ${i} for testing`,
        });
        await addEntryWithEmbedding(entry);
      }

      const results = await service.retrieve({
        intent: 'pattern testing',
        topK: 3,
      });

      expect(results.length).toBeLessThanOrEqual(3);
    });

    it('should filter by entry types', async () => {
      const pattern = createContextEntry({
        type: 'pattern',
        content: 'A reusable pattern',
      });
      const architecture = createContextEntry({
        type: 'architecture',
        content: 'Architecture decision',
      });
      await addEntryWithEmbedding(pattern);
      await addEntryWithEmbedding(architecture);

      const results = await service.retrieve({
        intent: 'reusable pattern architecture',
        types: ['pattern'],
      });

      expect(results.every(r => r.entry.type === 'pattern')).toBe(true);
    });

    it('should include score breakdown', async () => {
      const entry = createContextEntry({
        type: 'lesson',
        content: 'Important lesson about error handling',
      });
      await addEntryWithEmbedding(entry);

      const results = await service.retrieve({ intent: 'error handling' });

      expect(results.length).toBeGreaterThan(0);
      const breakdown = results[0].scoreBreakdown;
      expect(breakdown).toBeDefined();
      expect(breakdown!.similarity).toBeGreaterThanOrEqual(0);
      expect(breakdown!.similarity).toBeLessThanOrEqual(1);
      expect(breakdown!.recency).toBeGreaterThanOrEqual(0);
      expect(breakdown!.recency).toBeLessThanOrEqual(1);
      expect(breakdown!.typeBoost).toBeGreaterThan(0);
    });
  });

  describe('recency weighting', () => {
    it('should give higher scores to recent entries', async () => {
      const now = new Date();
      const oldDate = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000); // 60 days ago

      const recentEntry = createContextEntry({
        type: 'pattern',
        content: 'Recent authentication pattern',
        createdAt: now,
      });
      const oldEntry = createContextEntry({
        type: 'pattern',
        content: 'Old authentication pattern',
        createdAt: oldDate,
      });

      await addEntryWithEmbedding(recentEntry);
      await addEntryWithEmbedding(oldEntry);

      const results = await service.retrieve({ intent: 'authentication pattern' });

      expect(results.length).toBe(2);
      // Recent entry should have higher recency score
      const recentResult = results.find(r => r.entry.id === recentEntry.id);
      const oldResult = results.find(r => r.entry.id === oldEntry.id);

      expect(recentResult).toBeDefined();
      expect(oldResult).toBeDefined();
      expect(recentResult!.scoreBreakdown!.recency).toBeGreaterThan(
        oldResult!.scoreBreakdown!.recency,
      );
    });
  });

  describe('formatForPrompt', () => {
    it('should return empty string for no entries', () => {
      const formatted = service.formatForPrompt([]);
      expect(formatted).toBe('');
    });

    it('should format entries by type', async () => {
      const entry = createContextEntry({
        type: 'architecture',
        content: 'Use microservices architecture for scalability',
        source: { phase: 'plan', timestamp: new Date() },
      });
      await addEntryWithEmbedding(entry);

      const results = await service.retrieve({ intent: 'architecture' });
      const formatted = service.formatForPrompt(results);

      expect(formatted).toContain('# Relevant Project Context');
      expect(formatted).toContain('## Architectural Decisions');
      expect(formatted).toContain('microservices');
      expect(formatted).toContain('Source: plan phase');
    });

    it('should truncate long content', () => {
      // Test formatting directly without relying on retrieval
      const longContent = 'A'.repeat(1000);
      const entry = createContextEntry({
        type: 'pattern',
        content: longContent,
      });

      // Create mock retrieved context
      const mockResults = [{
        entry,
        score: 0.9,
        scoreBreakdown: { similarity: 0.9, recency: 1.0, typeBoost: 1.1 },
      }];

      const formatted = service.formatForPrompt(mockResults);
      expect(formatted.length).toBeGreaterThan(0);
      // The content should be truncated (max 500 chars per entry + header)
      expect(formatted.length).toBeLessThan(longContent.length);
      expect(formatted).toContain('...');
    });

    it('should format type names correctly', async () => {
      const antiPattern = createContextEntry({
        type: 'anti-pattern',
        content: 'Never use eval() for parsing JSON',
      });
      await addEntryWithEmbedding(antiPattern);

      const results = await service.retrieve({ intent: 'eval json' });
      const formatted = service.formatForPrompt(results);

      expect(formatted).toContain('## Anti-Patterns to Avoid');
    });
  });
});
