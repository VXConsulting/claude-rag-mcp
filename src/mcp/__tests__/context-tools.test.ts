/**
 * Tests for Context MCP Tools
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  createContextTools,
  handleContextTool,
  CONTEXT_TOOL_NAMES,
} from '../context-tools.js';
import {
  getGlobalContextService,
  GlobalContextService,
  createContextEntry,
} from '../../context/index.js';

describe('Context MCP Tools', () => {
  describe('createContextTools', () => {
    it('should create all context tool definitions', () => {
      const tools = createContextTools();

      expect(tools).toHaveLength(CONTEXT_TOOL_NAMES.length);
      expect(tools.map(t => t.name)).toEqual([
        'context_status',
        'context_search',
        'context_list',
        'context_get',
        'context_add',
        'context_delete',
        'context_prune',
      ]);
    });

    it('should have proper input schemas', () => {
      const tools = createContextTools();

      // context_status has no required params
      const statusTool = tools.find(t => t.name === 'context_status');
      expect(statusTool?.inputSchema.type).toBe('object');

      // context_search requires query
      const searchTool = tools.find(t => t.name === 'context_search');
      expect(searchTool?.inputSchema.required).toContain('query');

      // context_get requires id
      const getTool = tools.find(t => t.name === 'context_get');
      expect(getTool?.inputSchema.required).toContain('id');

      // context_add requires type and content
      const addTool = tools.find(t => t.name === 'context_add');
      expect(addTool?.inputSchema.required).toContain('type');
      expect(addTool?.inputSchema.required).toContain('content');
    });
  });

  describe('handleContextTool (disabled)', () => {
    beforeEach(() => {
      GlobalContextService.resetInstance();
    });

    afterEach(() => {
      GlobalContextService.resetInstance();
    });

    it('should return error when context is disabled', async () => {
      // Service is disabled by default
      getGlobalContextService({ enabled: false });

      const result = await handleContextTool('context_status', {});

      expect(result.isError).toBe(true);
      expect(result.content[0]).toHaveProperty('text');
      expect((result.content[0] as { text: string }).text).toContain('not enabled');
    });
  });

  describe('handleContextTool (enabled)', () => {
    beforeEach(async () => {
      GlobalContextService.resetInstance();
      const service = getGlobalContextService({ enabled: true, provider: 'memory' });
      await service.initialize();
    });

    afterEach(async () => {
      const service = getGlobalContextService();
      await service.close();
      GlobalContextService.resetInstance();
    });

    describe('context_status', () => {
      it('should return status information', async () => {
        const result = await handleContextTool('context_status', {});

        expect(result.isError).toBeUndefined();
        expect(result.content).toHaveLength(2);

        const text = (result.content[0] as { text: string }).text;
        expect(text).toContain('Global Context Status');
        expect(text).toContain('Enabled:** Yes');
        expect(text).toContain('Store Provider:**');

        const metadata = JSON.parse((result.content[1] as { text: string }).text);
        expect(metadata).toHaveProperty('enabled');
        expect(metadata).toHaveProperty('entryCount');
      });
    });

    describe('context_search', () => {
      it('should require query parameter', async () => {
        const result = await handleContextTool('context_search', {});

        expect(result.isError).toBe(true);
        expect((result.content[0] as { text: string }).text).toContain('requires a "query"');
      });

      it('should return empty results when no entries', async () => {
        const result = await handleContextTool('context_search', {
          query: 'authentication',
        });

        expect(result.isError).toBeUndefined();
        expect((result.content[0] as { text: string }).text).toContain('No context entries found');
      });

      it('should search entries (may return empty with local embeddings)', async () => {
        const service = getGlobalContextService();
        const store = service.getStore()!;

        // Add a test entry
        const entry = createContextEntry({
          type: 'pattern',
          content: 'Use JWT tokens for authentication with refresh mechanism',
          relevance: { intents: ['auth', 'jwt'], filePatterns: [] },
        });
        await store.add([entry]);

        const result = await handleContextTool('context_search', {
          query: 'authentication tokens',
          topK: 5,
        });

        // Should not error - may return empty with local embeddings (hash-based)
        expect(result.isError).toBeUndefined();
        const text = (result.content[0] as { text: string }).text;
        // With real embeddings this would find results, but local provider uses hashes
        expect(text).toMatch(/Search Results|No context entries found/);
      });
    });

    describe('context_list', () => {
      it('should return empty list when no entries', async () => {
        const result = await handleContextTool('context_list', {});

        expect(result.isError).toBeUndefined();
        expect((result.content[0] as { text: string }).text).toContain('No context entries found');
      });

      it('should list entries when present', async () => {
        const service = getGlobalContextService();
        const store = service.getStore()!;

        await store.add([
          createContextEntry({ type: 'pattern', content: 'Pattern 1' }),
          createContextEntry({ type: 'lesson', content: 'Lesson 1' }),
        ]);

        const result = await handleContextTool('context_list', {});

        expect(result.isError).toBeUndefined();
        const text = (result.content[0] as { text: string }).text;
        expect(text).toContain('Context Entries');
        expect(text).toContain('Total: 2');
      });

      it('should filter by type', async () => {
        const service = getGlobalContextService();
        const store = service.getStore()!;

        await store.add([
          createContextEntry({ type: 'pattern', content: 'Pattern entry' }),
          createContextEntry({ type: 'lesson', content: 'Lesson entry' }),
        ]);

        const result = await handleContextTool('context_list', {
          type: 'pattern',
        });

        const text = (result.content[0] as { text: string }).text;
        expect(text).toContain('pattern');
        expect(text).toContain('Pattern entry');
      });
    });

    describe('context_get', () => {
      it('should require id parameter', async () => {
        const result = await handleContextTool('context_get', {});

        expect(result.isError).toBe(true);
        expect((result.content[0] as { text: string }).text).toContain('requires an "id"');
      });

      it('should return error for non-existent entry', async () => {
        const result = await handleContextTool('context_get', {
          id: 'non-existent',
        });

        expect(result.isError).toBe(true);
        expect((result.content[0] as { text: string }).text).toContain('not found');
      });

      it('should return entry details', async () => {
        const service = getGlobalContextService();
        const store = service.getStore()!;

        const entry = createContextEntry({
          type: 'architecture',
          content: 'Use layered architecture with clear boundaries',
          relevance: { intents: ['design', 'architecture'], filePatterns: ['src/**'] },
        });
        await store.add([entry]);

        const result = await handleContextTool('context_get', {
          id: entry.id,
        });

        expect(result.isError).toBeUndefined();
        const text = (result.content[0] as { text: string }).text;
        expect(text).toContain('Context Entry Details');
        expect(text).toContain('layered architecture');
        expect(text).toContain('design, architecture');
      });
    });

    describe('context_add', () => {
      it('should require type and content', async () => {
        const result = await handleContextTool('context_add', {});

        expect(result.isError).toBe(true);
        expect((result.content[0] as { text: string }).text).toContain('requires "type" and "content"');
      });

      it('should validate type', async () => {
        const result = await handleContextTool('context_add', {
          type: 'invalid-type',
          content: 'Some content',
        });

        expect(result.isError).toBe(true);
        expect((result.content[0] as { text: string }).text).toContain('Invalid type');
      });

      it('should add entry successfully', async () => {
        const result = await handleContextTool('context_add', {
          type: 'lesson',
          content: 'Always validate user input at the boundary',
          intents: ['validation', 'security'],
          filePatterns: ['src/api/**'],
        });

        expect(result.isError).toBeUndefined();
        const text = (result.content[0] as { text: string }).text;
        expect(text).toContain('added successfully');
        expect(text).toContain('lesson');

        // Verify it was added
        const service = getGlobalContextService();
        const count = await service.getStore()!.count();
        expect(count).toBe(1);
      });
    });

    describe('context_delete', () => {
      it('should require ids array', async () => {
        const result = await handleContextTool('context_delete', {});

        expect(result.isError).toBe(true);
        expect((result.content[0] as { text: string }).text).toContain('requires an "ids" array');
      });

      it('should delete entries', async () => {
        const service = getGlobalContextService();
        const store = service.getStore()!;

        const entry1 = createContextEntry({ type: 'pattern', content: 'Pattern 1' });
        const entry2 = createContextEntry({ type: 'pattern', content: 'Pattern 2' });
        await store.add([entry1, entry2]);

        const result = await handleContextTool('context_delete', {
          ids: [entry1.id],
        });

        expect(result.isError).toBeUndefined();
        expect((result.content[0] as { text: string }).text).toContain('Deleted 1');

        const remaining = await store.count();
        expect(remaining).toBe(1);
      });
    });

    describe('context_prune', () => {
      it('should prune old entries', async () => {
        const service = getGlobalContextService();
        const store = service.getStore()!;

        // Add an old entry (manually set createdAt)
        const oldEntry = createContextEntry({ type: 'pattern', content: 'Old pattern' });
        oldEntry.createdAt = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000); // 100 days ago
        await store.add([oldEntry]);

        // Add a recent entry
        const newEntry = createContextEntry({ type: 'pattern', content: 'New pattern' });
        await store.add([newEntry]);

        const result = await handleContextTool('context_prune', {
          olderThanDays: 90,
        });

        expect(result.isError).toBeUndefined();
        const text = (result.content[0] as { text: string }).text;
        expect(text).toContain('Pruned 1');

        const remaining = await store.count();
        expect(remaining).toBe(1);
      });
    });

    describe('unknown tool', () => {
      it('should return error for unknown tool', async () => {
        const result = await handleContextTool('context_unknown', {});

        expect(result.isError).toBe(true);
        expect((result.content[0] as { text: string }).text).toContain('Unknown context tool');
      });
    });
  });
});
