/**
 * Ingestion Service Tests - Global Context Module
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { IngestionService } from '../ingestion.service.js';
import { MemoryContextStore } from '../context-store.js';
import { LocalEmbeddingProvider } from '../embedding-provider.js';
import type { IngestionInput } from '../types.js';

describe('IngestionService', () => {
  let store: MemoryContextStore;
  let embeddingProvider: LocalEmbeddingProvider;
  let service: IngestionService;

  beforeEach(async () => {
    store = new MemoryContextStore();
    await store.initialize();
    embeddingProvider = new LocalEmbeddingProvider(64);
    service = new IngestionService({
      store,
      embeddingProvider,
      config: {
        artifactTypes: ['architecture', 'pattern', 'style', 'lesson', 'anti-pattern'],
        autoArchive: false,
      },
    });
  });

  afterEach(async () => {
    await store.close();
  });

  describe('ingest', () => {
    it('should return 0 for empty phase results', async () => {
      const input: IngestionInput = {
        task: { id: 'task-1', intent: 'Test task' },
        phaseResults: new Map(),
      };

      const count = await service.ingest(input);
      expect(count).toBe(0);
    });

    it('should skip non-completed phases', async () => {
      const input: IngestionInput = {
        task: { id: 'task-1', intent: 'Test task' },
        phaseResults: new Map([
          ['plan', {
            summary: 'Plan failed',
            artifacts: [],
            status: 'failed',
          }],
        ]),
      };

      const count = await service.ingest(input);
      expect(count).toBe(0);
    });

    it('should extract architecture decisions from plan phase', async () => {
      const input: IngestionInput = {
        task: { id: 'task-1', intent: 'Implement authentication' },
        phaseResults: new Map([
          ['plan', {
            summary: 'Decided to use JWT tokens for authentication',
            artifacts: [{
              type: 'spec',
              content: `## Approach
Use JWT tokens with refresh token rotation for security.
The architecture decision was to separate auth into its own service.`,
            }],
            status: 'completed',
          }],
        ]),
      };

      const count = await service.ingest(input);
      expect(count).toBeGreaterThan(0);

      const entries = store.getAll();
      expect(entries.some(e => e.type === 'architecture')).toBe(true);
    });

    it('should extract lessons from review phase', async () => {
      const input: IngestionInput = {
        task: { id: 'task-1', intent: 'Fix bug' },
        phaseResults: new Map([
          ['review', {
            summary: 'Code review completed with suggestions',
            artifacts: [{
              type: 'review',
              content: `## Suggestions
Remember to always validate user input before processing.
This approach worked well and should be reused.`,
            }],
            status: 'approved',
          }],
        ]),
      };

      const count = await service.ingest(input);
      expect(count).toBeGreaterThan(0);

      const entries = store.getAll();
      expect(entries.some(e => e.type === 'lesson')).toBe(true);
    });

    it('should extract anti-patterns from review issues', async () => {
      const input: IngestionInput = {
        task: { id: 'task-1', intent: 'Implement feature' },
        phaseResults: new Map([
          ['review', {
            summary: 'Issues found in code',
            artifacts: [{
              type: 'review',
              content: `## Issues
- Avoid using any type in TypeScript, always specify types
- Don't use setTimeout for critical operations`,
            }],
            status: 'completed',
          }],
        ]),
      };

      const count = await service.ingest(input);
      expect(count).toBeGreaterThan(0);

      const entries = store.getAll();
      expect(entries.some(e => e.type === 'anti-pattern')).toBe(true);
    });

    it('should add embeddings to entries', async () => {
      const input: IngestionInput = {
        task: { id: 'task-1', intent: 'Test embedding' },
        phaseResults: new Map([
          ['plan', {
            summary: 'Architectural decision made',
            artifacts: [],
            status: 'completed',
          }],
        ]),
      };

      await service.ingest(input);
      const entries = store.getAll();

      // All entries should have embeddings
      for (const entry of entries) {
        expect(entry.embedding).toBeDefined();
        expect(entry.embedding!.length).toBe(64);
      }
    });

    it('should deduplicate similar entries', async () => {
      const input: IngestionInput = {
        task: { id: 'task-1', intent: 'Test dedup' },
        phaseResults: new Map([
          ['plan', {
            summary: 'Decided to use microservices architecture',
            artifacts: [{
              type: 'spec',
              content: 'Decided to use microservices architecture for scalability',
            }],
            status: 'completed',
          }],
        ]),
      };

      const count = await service.ingest(input);
      // Should not create duplicate entries for similar content
      expect(count).toBeLessThanOrEqual(2);
    });

    it('should filter by configured artifact types', async () => {
      // Create service with limited types
      const limitedService = new IngestionService({
        store,
        embeddingProvider,
        config: {
          artifactTypes: ['architecture'], // Only architecture
          autoArchive: false,
        },
      });

      const input: IngestionInput = {
        task: { id: 'task-1', intent: 'Test filter' },
        phaseResults: new Map([
          ['plan', {
            summary: 'Architecture decision and learned something',
            artifacts: [{
              type: 'spec',
              content: 'Architecture: Use REST API. Lesson learned: always document.',
            }],
            status: 'completed',
          }],
        ]),
      };

      await limitedService.ingest(input);
      const entries = store.getAll();

      // Should only have architecture entries
      expect(entries.every(e => e.type === 'architecture')).toBe(true);
    });

    it('should preserve source metadata', async () => {
      const input: IngestionInput = {
        task: { id: 'task-123', intent: 'Implement feature X' },
        phaseResults: new Map([
          ['plan', {
            summary: 'Architecture decision: use singleton pattern for service',
            artifacts: [{
              type: 'spec',
              content: `## Approach
Decided to use the singleton pattern for the database service.
This architecture decision ensures single connection pool.`,
            }],
            status: 'completed',
          }],
        ]),
      };

      await service.ingest(input);
      const entries = store.getAll();

      expect(entries.length).toBeGreaterThan(0);
      for (const entry of entries) {
        expect(entry.source.taskId).toBe('task-123');
        expect(entry.source.phase).toBe('plan');
        expect(entry.source.timestamp).toBeInstanceOf(Date);
      }
    });
  });

  describe('auto-archive', () => {
    it('should prune old entries when autoArchive is enabled', async () => {
      // Create service with auto-archive
      const archiveService = new IngestionService({
        store,
        embeddingProvider,
        config: {
          artifactTypes: ['architecture'],
          autoArchive: true,
          maxAge: 30, // 30 days
        },
      });

      // Add an old entry directly
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 60); // 60 days ago

      await store.add([{
        id: 'old-entry',
        type: 'architecture',
        content: 'Old architecture decision',
        source: { timestamp: oldDate },
        relevance: { intents: [], filePatterns: [] },
        metadata: {},
        createdAt: oldDate,
      }]);

      // Ingest new content (should trigger prune)
      const input: IngestionInput = {
        task: { id: 'task-1', intent: 'New task' },
        phaseResults: new Map([
          ['plan', {
            summary: 'New architecture decision',
            artifacts: [],
            status: 'completed',
          }],
        ]),
      };

      await archiveService.ingest(input);

      // Old entry should be pruned
      const entries = store.getAll();
      expect(entries.find(e => e.id === 'old-entry')).toBeUndefined();
    });
  });
});
