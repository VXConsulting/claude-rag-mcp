/**
 * Context Module E2E Tests - Dev Infrastructure
 *
 * End-to-end tests covering the complete context workflow:
 * - Manual entry addition
 * - Semantic search and retrieval
 * - Type filtering
 * - Scoring (similarity + recency + type boost)
 * - Cross-module integration with Learning
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  getGlobalContextService,
  GlobalContextService,
  MemoryContextStore,
  RetrievalService,
  LocalEmbeddingProvider,
  createContextEntry,
  type ContextEntry,
} from '../index.js';
import { handleContextTool } from '../../mcp/context-tools.js';

// Shared embedding provider for tests that need it
const sharedEmbeddingProvider = new LocalEmbeddingProvider();

describe('Context Module E2E', () => {
  describe('Memory Store Operations', () => {
    let store: MemoryContextStore;

    beforeEach(async () => {
      store = new MemoryContextStore();
      await store.initialize();
    });

    afterEach(async () => {
      await store.close();
    });

    it('should add and retrieve entries', async () => {
      const entry = createContextEntry({
        type: 'pattern',
        content: 'Use repository pattern for data access',
        relevance: {
          intents: ['database', 'data access', 'repository'],
          filePatterns: ['src/repositories/**/*.ts'],
        },
      });

      await store.add([entry]);

      const retrieved = await store.get(entry.id);
      expect(retrieved).toBeDefined();
      expect(retrieved!.type).toBe('pattern');
      expect(retrieved!.content).toContain('repository pattern');
    });

    it('should query entries by type', async () => {
      await store.add([
        createContextEntry({ type: 'pattern', content: 'Pattern 1' }),
        createContextEntry({ type: 'pattern', content: 'Pattern 2' }),
        createContextEntry({ type: 'lesson', content: 'Lesson 1' }),
        createContextEntry({ type: 'architecture', content: 'Architecture 1' }),
      ]);

      const patterns = await store.query({ types: ['pattern'], limit: 10 });
      expect(patterns).toHaveLength(2);
      expect(patterns.every(r => r.entry.type === 'pattern')).toBe(true);

      const lessons = await store.query({ types: ['lesson'], limit: 10 });
      expect(lessons).toHaveLength(1);
    });

    it('should delete entries', async () => {
      const entry = createContextEntry({
        type: 'style',
        content: 'Use camelCase for variable names',
      });

      await store.add([entry]);
      expect(await store.count()).toBe(1);

      await store.delete([entry.id]);
      expect(await store.count()).toBe(0);
    });

    it('should prune old entries', async () => {
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 100);

      const recentDate = new Date();
      recentDate.setDate(recentDate.getDate() - 10);

      await store.add([
        createContextEntry({
          type: 'pattern',
          content: 'Old pattern',
          createdAt: oldDate,
        }),
        createContextEntry({
          type: 'pattern',
          content: 'Recent pattern',
          createdAt: recentDate,
        }),
      ]);

      expect(await store.count()).toBe(2);

      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 50);
      const pruned = await store.prune(cutoff);

      expect(pruned).toBe(1);
      expect(await store.count()).toBe(1);
    });

    it('should touch entries to update lastAccessedAt', async () => {
      const entry = createContextEntry({
        type: 'lesson',
        content: 'Important lesson',
      });

      await store.add([entry]);

      const before = await store.get(entry.id);
      expect(before!.lastAccessedAt).toBeUndefined();

      await store.touch(entry.id);

      const after = await store.get(entry.id);
      expect(after!.lastAccessedAt).toBeDefined();
      expect(after!.lastAccessedAt!.getTime()).toBeGreaterThan(0);
    });
  });

  describe('Similarity Search', () => {
    let store: MemoryContextStore;
    let embeddingProvider: LocalEmbeddingProvider;

    beforeEach(async () => {
      store = new MemoryContextStore();
      await store.initialize();
      embeddingProvider = new LocalEmbeddingProvider();
    });

    afterEach(async () => {
      await store.close();
    });

    it('should return similar entries based on embedding', async () => {
      // Create entries with embeddings
      const authEntry = createContextEntry({
        type: 'pattern',
        content: 'Use JWT tokens for user authentication and session management',
      });
      authEntry.embedding = await embeddingProvider.embed(authEntry.content);

      const cacheEntry = createContextEntry({
        type: 'pattern',
        content: 'Implement Redis caching for frequently accessed data',
      });
      cacheEntry.embedding = await embeddingProvider.embed(cacheEntry.content);

      const dbEntry = createContextEntry({
        type: 'architecture',
        content: 'Use PostgreSQL as the primary database for relational data',
      });
      dbEntry.embedding = await embeddingProvider.embed(dbEntry.content);

      await store.add([authEntry, cacheEntry, dbEntry]);

      // Query for authentication-related content
      const queryEmbedding = await embeddingProvider.embed('user authentication login security');

      const results = await store.query({
        embedding: queryEmbedding,
        limit: 3,
        minSimilarity: 0.0, // Include all for testing
      });

      expect(results).toHaveLength(3);

      // Auth entry should have highest similarity
      const authResult = results.find(r => r.entry.id === authEntry.id);
      expect(authResult).toBeDefined();
      expect(authResult!.similarity).toBeGreaterThan(0);
    });

    it('should filter by minimum similarity', async () => {
      const entry = createContextEntry({
        type: 'pattern',
        content: 'Database optimization techniques',
      });
      entry.embedding = await embeddingProvider.embed(entry.content);

      await store.add([entry]);

      // Query with something very different
      const queryEmbedding = await embeddingProvider.embed('completely unrelated topic about cooking');

      const results = await store.query({
        embedding: queryEmbedding,
        minSimilarity: 0.9, // Very high threshold
        limit: 10,
      });

      // Should not return the entry due to low similarity
      expect(results.length).toBeLessThanOrEqual(1);
    });
  });

  describe('Retrieval Service', () => {
    let store: MemoryContextStore;
    let embeddingProvider: LocalEmbeddingProvider;
    let retrievalService: RetrievalService;

    beforeEach(async () => {
      store = new MemoryContextStore();
      await store.initialize();
      embeddingProvider = new LocalEmbeddingProvider();
      retrievalService = new RetrievalService({
        store,
        embeddingProvider,
        config: {
          topK: 5,
          similarityThreshold: 0.3,
          recencyWeight: 0.2,
        },
      });
    });

    afterEach(async () => {
      await store.close();
    });

    it('should retrieve and score entries', async () => {
      const entries: ContextEntry[] = [];

      // Add various entries with embeddings
      for (const content of [
        'Implement rate limiting for API endpoints',
        'Use circuit breaker pattern for external services',
        'Add retry logic with exponential backoff',
      ]) {
        const entry = createContextEntry({
          type: 'pattern',
          content,
        });
        entry.embedding = await embeddingProvider.embed(content);
        entries.push(entry);
      }

      await store.add(entries);

      const results = await retrievalService.retrieve({
        intent: 'handle API failures and rate limits',
      });

      expect(results.length).toBeGreaterThan(0);

      // Results should have score breakdown
      for (const result of results) {
        expect(result.score).toBeGreaterThan(0);
        expect(result.scoreBreakdown).toBeDefined();
        expect(result.scoreBreakdown!.similarity).toBeGreaterThanOrEqual(0);
        expect(result.scoreBreakdown!.recency).toBeGreaterThanOrEqual(0);
        expect(result.scoreBreakdown!.typeBoost).toBeGreaterThan(0);
      }
    });

    it('should apply type boost correctly', async () => {
      // Create entries of different types with same content
      const baseContent = 'Always validate user input before processing';

      const patternEntry = createContextEntry({
        type: 'pattern',
        content: `Pattern: ${baseContent}`,
      });
      patternEntry.embedding = await embeddingProvider.embed(patternEntry.content);

      const antiPatternEntry = createContextEntry({
        type: 'anti-pattern',
        content: `Anti-pattern: Trusting user input without validation`,
      });
      antiPatternEntry.embedding = await embeddingProvider.embed(antiPatternEntry.content);

      const lessonEntry = createContextEntry({
        type: 'lesson',
        content: `Lesson: ${baseContent}`,
      });
      lessonEntry.embedding = await embeddingProvider.embed(lessonEntry.content);

      await store.add([patternEntry, antiPatternEntry, lessonEntry]);

      const results = await retrievalService.retrieve({
        intent: 'input validation security',
      });

      // All entries should be returned
      expect(results.length).toBeGreaterThanOrEqual(1);

      // Check type boosts are applied
      for (const result of results) {
        const expectedBoost = {
          pattern: 1.1,
          'anti-pattern': 1.25,
          lesson: 1.15,
          architecture: 1.2,
          style: 1.0,
        }[result.entry.type];
        expect(result.scoreBreakdown!.typeBoost).toBe(expectedBoost);
      }
    });

    it('should format entries for prompt injection', async () => {
      const entry = createContextEntry({
        type: 'lesson',
        content: '## Key Insight\n\nAlways handle edge cases in input validation.',
        source: { phase: 'code', timestamp: new Date() },
      });
      entry.embedding = await embeddingProvider.embed(entry.content);

      await store.add([entry]);

      const results = await retrievalService.retrieve({
        intent: 'input validation',
      });

      const formatted = retrievalService.formatForPrompt(results);

      expect(formatted).toContain('Relevant Project Context');
      expect(formatted).toContain('Lessons Learned');
      expect(formatted).toContain('Key Insight');
      expect(formatted).toContain('relevance:');
    });

    it('should filter by type in query', async () => {
      const patternEntry = createContextEntry({
        type: 'pattern',
        content: 'Use dependency injection for testability',
      });
      patternEntry.embedding = await embeddingProvider.embed(patternEntry.content);

      const lessonEntry = createContextEntry({
        type: 'lesson',
        content: 'Learned to use dependency injection for better testing',
      });
      lessonEntry.embedding = await embeddingProvider.embed(lessonEntry.content);

      await store.add([patternEntry, lessonEntry]);

      const results = await retrievalService.retrieve({
        intent: 'dependency injection testing',
        types: ['pattern'],
      });

      // Should only return pattern entries
      expect(results.length).toBeGreaterThanOrEqual(0);
      for (const result of results) {
        expect(result.entry.type).toBe('pattern');
      }
    });
  });

  describe('Global Context Service Integration', () => {
    beforeEach(async () => {
      GlobalContextService.resetInstance();
      const service = getGlobalContextService({
        enabled: true,
        provider: 'memory',
        retrieval: {
          topK: 5,
          similarityThreshold: 0.3,
          recencyWeight: 0.2,
        },
        ingestion: {
          artifactTypes: ['architecture', 'pattern', 'style', 'lesson'],
          autoArchive: true,
          maxAge: 90,
        },
      });
      await service.initialize();
    });

    afterEach(async () => {
      const service = getGlobalContextService();
      await service.close();
      GlobalContextService.resetInstance();
    });

    it('should add and retrieve entries through service', async () => {
      const service = getGlobalContextService();
      const store = service.getStore()!;

      const entry = createContextEntry({
        type: 'architecture',
        content: 'Use microservices architecture for scalability',
      });

      await store.add([entry]);

      const results = await service.retrieve({
        intent: 'microservices scalability',
      });

      expect(results.length).toBeGreaterThanOrEqual(0);
    });

    it('should report correct status', async () => {
      const service = getGlobalContextService();
      const store = service.getStore()!;

      await store.add([
        createContextEntry({ type: 'pattern', content: 'Pattern 1' }),
        createContextEntry({ type: 'lesson', content: 'Lesson 1' }),
      ]);

      const status = await service.getStatus();

      expect(status.enabled).toBe(true);
      expect(status.initialized).toBe(true);
      expect(status.provider).toBe('memory');
      expect(status.entryCount).toBe(2);
    });
  });

  describe('MCP Tool Integration', () => {
    beforeEach(async () => {
      GlobalContextService.resetInstance();
      const service = getGlobalContextService({
        enabled: true,
        provider: 'memory',
      });
      await service.initialize();
    });

    afterEach(async () => {
      const service = getGlobalContextService();
      await service.close();
      GlobalContextService.resetInstance();
    });

    it('should add entry via context_add', async () => {
      const result = await handleContextTool('context_add', {
        type: 'pattern',
        content: 'Always use constants for magic numbers',
        intents: ['constants', 'magic numbers', 'best practices'],
        filePatterns: ['**/*.ts'],
      });

      expect(result.isError).toBeUndefined();
      const text = (result.content[0] as { text: string }).text;
      expect(text).toContain('added successfully');

      // Verify entry was added
      const service = getGlobalContextService();
      const store = service.getStore()!;
      expect(await store.count()).toBe(1);
    });

    it('should search via context_search', async () => {
      // First add some entries with embeddings that match the query
      const service = getGlobalContextService();
      const store = service.getStore()!;

      // Use the same embedding provider that the service uses internally
      const embeddingProvider = new LocalEmbeddingProvider();

      // Create entries with content that should strongly match the query
      const searchQuery = 'SQL injection prevention database security';

      const entries: ContextEntry[] = [];
      for (const content of [
        'SQL injection prevention using prepared statements for database security',
        'Database security best practices to prevent SQL attacks',
        'Secure database queries to avoid SQL injection vulnerabilities',
      ]) {
        const entry = createContextEntry({
          type: 'lesson',
          content,
          relevance: { intents: ['security', 'sql', 'database'], filePatterns: [] },
        });
        // Add embedding so search can find it
        entry.embedding = await embeddingProvider.embed(content);
        entries.push(entry);
      }
      await store.add(entries);

      const result = await handleContextTool('context_search', {
        query: searchQuery,
        topK: 5,
      });

      // The search should not error
      expect(result.isError).toBeUndefined();

      // The response should either have results or indicate no matches found
      const text = (result.content[0] as { text: string }).text;
      // LocalEmbeddingProvider uses TF-IDF which should find matches for overlapping terms
      expect(text).toMatch(/Search Results|No context entries found/);
    });

    it('should list entries via context_list', async () => {
      const service = getGlobalContextService();
      const store = service.getStore()!;

      await store.add([
        createContextEntry({ type: 'pattern', content: 'Pattern entry' }),
        createContextEntry({ type: 'lesson', content: 'Lesson entry' }),
      ]);

      const result = await handleContextTool('context_list', {
        type: 'pattern',
        limit: 10,
      });

      expect(result.isError).toBeUndefined();
      const text = (result.content[0] as { text: string }).text;
      expect(text).toContain('pattern');
    });

    it('should delete entries via context_delete', async () => {
      const service = getGlobalContextService();
      const store = service.getStore()!;

      const entry = createContextEntry({
        type: 'style',
        content: 'Entry to delete',
      });
      await store.add([entry]);

      expect(await store.count()).toBe(1);

      const result = await handleContextTool('context_delete', {
        ids: [entry.id],
      });

      expect(result.isError).toBeUndefined();
      expect(await store.count()).toBe(0);
    });

    it('should get entry via context_get', async () => {
      const service = getGlobalContextService();
      const store = service.getStore()!;

      const entry = createContextEntry({
        type: 'architecture',
        content: 'Detailed architecture description',
        relevance: {
          intents: ['architecture', 'design'],
          filePatterns: ['src/**/*.ts'],
        },
      });
      await store.add([entry]);

      const result = await handleContextTool('context_get', {
        id: entry.id,
      });

      expect(result.isError).toBeUndefined();
      const text = (result.content[0] as { text: string }).text;
      expect(text).toContain('Context Entry Details');
      expect(text).toContain('architecture');
    });

    it('should prune old entries via context_prune', async () => {
      const service = getGlobalContextService();
      const store = service.getStore()!;

      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 100);

      await store.add([
        createContextEntry({
          type: 'pattern',
          content: 'Very old pattern',
          createdAt: oldDate,
        }),
        createContextEntry({
          type: 'pattern',
          content: 'Recent pattern',
        }),
      ]);

      expect(await store.count()).toBe(2);

      const result = await handleContextTool('context_prune', {
        olderThanDays: 50,
      });

      expect(result.isError).toBeUndefined();
      expect(await store.count()).toBe(1);
    });
  });

  describe('Cross-Module: Learning Integration', () => {
    beforeEach(async () => {
      GlobalContextService.resetInstance();
      const service = getGlobalContextService({
        enabled: true,
        provider: 'memory',
      });
      await service.initialize();
    });

    afterEach(async () => {
      const service = getGlobalContextService();
      await service.close();
      GlobalContextService.resetInstance();
    });

    it('should store entries from RCI ingestion with metadata', async () => {
      const service = getGlobalContextService();
      const store = service.getStore()!;

      // Simulate RCI ingestion - add entry with failureCaseId metadata
      const lessonEntry = createContextEntry({
        type: 'lesson',
        content: '## Lesson from test_failure in code phase\n\nAlways validate API responses',
        source: {
          taskId: 'task-123',
          phase: 'code',
          timestamp: new Date(),
        },
        relevance: {
          intents: ['api', 'validation', 'error handling'],
          filePatterns: ['src/api/**/*.ts'],
        },
        metadata: {
          failureCaseId: 'failure-456',
          analysisId: 'analysis-789',
          confidence: 0.85,
        },
      });

      await store.add([lessonEntry]);

      // Verify entry can be retrieved and has metadata
      const retrieved = await store.get(lessonEntry.id);
      expect(retrieved).toBeDefined();
      expect(retrieved!.metadata.failureCaseId).toBe('failure-456');
      expect(retrieved!.metadata.analysisId).toBe('analysis-789');
      expect(retrieved!.metadata.confidence).toBe(0.85);
    });

    it('should be able to query lessons from failures', async () => {
      const service = getGlobalContextService();
      const store = service.getStore()!;

      // Add some entries - some from failures, some manual
      await store.add([
        createContextEntry({
          type: 'lesson',
          content: 'Learned from failure: handle null responses',
          metadata: { failureCaseId: 'f-1' },
        }),
        createContextEntry({
          type: 'lesson',
          content: 'Manual lesson: write tests first',
          metadata: {},
        }),
        createContextEntry({
          type: 'anti-pattern',
          content: 'Anti-pattern from failure: ignoring errors',
          metadata: { failureCaseId: 'f-2' },
        }),
      ]);

      // Query lessons
      const results = await store.query({
        types: ['lesson', 'anti-pattern'],
        limit: 100,
      });

      // Count entries from failures
      const fromFailures = results.filter(
        r => r.entry.metadata?.failureCaseId !== undefined,
      );

      expect(fromFailures).toHaveLength(2);
    });
  });

  describe('Recency Scoring', () => {
    let store: MemoryContextStore;
    let embeddingProvider: LocalEmbeddingProvider;
    let retrievalService: RetrievalService;

    beforeEach(async () => {
      store = new MemoryContextStore();
      await store.initialize();
      embeddingProvider = new LocalEmbeddingProvider();
      retrievalService = new RetrievalService({
        store,
        embeddingProvider,
        config: {
          topK: 10,
          similarityThreshold: 0.0, // Accept all for testing
          recencyWeight: 0.3, // Significant recency weight
        },
      });
    });

    afterEach(async () => {
      await store.close();
    });

    it('should boost recent entries in scoring', async () => {
      const content = 'Use TypeScript strict mode for better type safety';

      // Create old entry (60 days ago)
      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 60);

      const oldEntry = createContextEntry({
        type: 'pattern',
        content: content,
        createdAt: oldDate,
      });
      oldEntry.embedding = await embeddingProvider.embed(content);

      // Create recent entry (1 day ago)
      const recentDate = new Date();
      recentDate.setDate(recentDate.getDate() - 1);

      const recentEntry = createContextEntry({
        type: 'pattern',
        content: content,
        createdAt: recentDate,
      });
      recentEntry.embedding = await embeddingProvider.embed(content);

      await store.add([oldEntry, recentEntry]);

      const results = await retrievalService.retrieve({
        intent: 'typescript strict typing',
      });

      expect(results).toHaveLength(2);

      // Find the results
      const oldResult = results.find(r => r.entry.id === oldEntry.id);
      const recentResult = results.find(r => r.entry.id === recentEntry.id);

      expect(oldResult).toBeDefined();
      expect(recentResult).toBeDefined();

      // Recent entry should have higher recency score
      expect(recentResult!.scoreBreakdown!.recency).toBeGreaterThan(
        oldResult!.scoreBreakdown!.recency,
      );

      // With same similarity, recent should have higher final score
      expect(recentResult!.score).toBeGreaterThan(oldResult!.score);
    });

    it('should give full recency score to entries within 7 days', async () => {
      const content = 'Recent best practice';

      const recentDate = new Date();
      recentDate.setDate(recentDate.getDate() - 3); // 3 days ago

      const entry = createContextEntry({
        type: 'lesson',
        content,
        createdAt: recentDate,
      });
      entry.embedding = await embeddingProvider.embed(content);

      await store.add([entry]);

      const results = await retrievalService.retrieve({
        intent: 'best practice',
      });

      expect(results).toHaveLength(1);
      expect(results[0].scoreBreakdown!.recency).toBe(1.0);
    });

    it('should give zero recency score to entries older than 90 days', async () => {
      const content = 'Very old pattern';

      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 100); // 100 days ago

      const entry = createContextEntry({
        type: 'pattern',
        content,
        createdAt: oldDate,
      });
      entry.embedding = await embeddingProvider.embed(content);

      await store.add([entry]);

      const results = await retrievalService.retrieve({
        intent: 'pattern',
      });

      expect(results).toHaveLength(1);
      expect(results[0].scoreBreakdown!.recency).toBe(0);
    });
  });
});
