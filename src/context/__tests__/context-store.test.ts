/**
 * Unit tests for MemoryContextStore
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { MemoryContextStore, ChromaDBContextStore, createContextStore } from '../context-store.js';
import type { ContextEntry, ContextEntryType } from '../types.js';

function createEntry(overrides: Partial<ContextEntry> = {}): ContextEntry {
  const now = new Date();
  return {
    id: randomUUID(),
    type: 'pattern' as ContextEntryType,
    content: 'Test content',
    createdAt: now,
    lastAccessedAt: now,
    ...overrides,
  };
}

describe('MemoryContextStore', () => {
  let store: MemoryContextStore;

  beforeEach(() => {
    store = new MemoryContextStore();
  });

  describe('initialization', () => {
    it('should initialize successfully', async () => {
      await store.initialize();
      expect(await store.isAvailable()).toBe(true);
    });

    it('should allow multiple initialize calls', async () => {
      await store.initialize();
      await store.initialize();
      expect(await store.count()).toBe(0);
    });

    it('should throw if not initialized when adding', async () => {
      await expect(store.add([createEntry()])).rejects.toThrow(
        'MemoryContextStore not initialized',
      );
    });

    it('should throw if not initialized when querying', async () => {
      await expect(store.query({})).rejects.toThrow('MemoryContextStore not initialized');
    });
  });

  describe('add', () => {
    beforeEach(async () => {
      await store.initialize();
    });

    it('should add a single entry', async () => {
      const entry = createEntry();
      await store.add([entry]);
      expect(await store.count()).toBe(1);
    });

    it('should add multiple entries', async () => {
      const entries = [createEntry(), createEntry(), createEntry()];
      await store.add(entries);
      expect(await store.count()).toBe(3);
    });

    it('should handle empty array', async () => {
      await store.add([]);
      expect(await store.count()).toBe(0);
    });

    it('should overwrite entry with same ID', async () => {
      const id = randomUUID();
      const entry1 = createEntry({ id, content: 'Original' });
      const entry2 = createEntry({ id, content: 'Updated' });

      await store.add([entry1]);
      await store.add([entry2]);

      const result = await store.get(id);
      expect(result?.content).toBe('Updated');
      expect(await store.count()).toBe(1);
    });

    it('should store entries with embeddings', async () => {
      const embedding = [0.1, 0.2, 0.3];
      const entry = createEntry({ embedding });
      await store.add([entry]);

      const result = await store.get(entry.id);
      expect(result?.embedding).toEqual(embedding);
    });

    it('should store all entry types', async () => {
      const types: ContextEntryType[] = [
        'architecture',
        'pattern',
        'style',
        'lesson',
        'anti-pattern',
      ];
      const entries = types.map(type => createEntry({ type }));
      await store.add(entries);
      expect(await store.count()).toBe(5);
    });
  });

  describe('query', () => {
    beforeEach(async () => {
      await store.initialize();
    });

    it('should return empty array for empty store', async () => {
      const results = await store.query({});
      expect(results).toEqual([]);
    });

    it('should return all entries when no filter', async () => {
      const entries = [createEntry(), createEntry()];
      await store.add(entries);
      const results = await store.query({});
      expect(results).toHaveLength(2);
    });

    describe('type filtering', () => {
      it('should filter by single type', async () => {
        const entries = [
          createEntry({ type: 'pattern' }),
          createEntry({ type: 'lesson' }),
          createEntry({ type: 'pattern' }),
        ];
        await store.add(entries);

        const results = await store.query({ types: ['pattern'] });
        expect(results).toHaveLength(2);
        expect(results.every(r => r.entry.type === 'pattern')).toBe(true);
      });

      it('should filter by multiple types', async () => {
        const entries = [
          createEntry({ type: 'pattern' }),
          createEntry({ type: 'lesson' }),
          createEntry({ type: 'architecture' }),
        ];
        await store.add(entries);

        const results = await store.query({ types: ['pattern', 'lesson'] });
        expect(results).toHaveLength(2);
      });

      it('should return empty for non-matching type', async () => {
        await store.add([createEntry({ type: 'pattern' })]);
        const results = await store.query({ types: ['architecture'] });
        expect(results).toHaveLength(0);
      });
    });

    describe('limit', () => {
      it('should limit results', async () => {
        const entries = Array.from({ length: 10 }, () => createEntry());
        await store.add(entries);

        const results = await store.query({ limit: 3 });
        expect(results).toHaveLength(3);
      });

      it('should return all if limit exceeds count', async () => {
        const entries = [createEntry(), createEntry()];
        await store.add(entries);

        const results = await store.query({ limit: 10 });
        expect(results).toHaveLength(2);
      });

      it('should handle limit of 0', async () => {
        await store.add([createEntry()]);
        const results = await store.query({ limit: 0 });
        expect(results).toHaveLength(1); // limit 0 means no limit
      });
    });

    describe('similarity search', () => {
      it('should calculate similarity when embedding provided', async () => {
        const embedding = [1, 0, 0];
        const entry = createEntry({ embedding: [1, 0, 0] });
        await store.add([entry]);

        const results = await store.query({ embedding });
        expect(results[0].similarity).toBeCloseTo(1);
      });

      it('should sort by similarity descending', async () => {
        const entries = [
          createEntry({ embedding: [1, 0, 0] }),
          createEntry({ embedding: [0.7, 0.7, 0] }),
          createEntry({ embedding: [0, 1, 0] }),
        ];
        await store.add(entries);

        const results = await store.query({ embedding: [1, 0, 0] });
        expect(results[0].similarity).toBeGreaterThan(results[1].similarity!);
        expect(results[1].similarity).toBeGreaterThan(results[2].similarity!);
      });

      it('should filter by minSimilarity', async () => {
        const entries = [
          createEntry({ embedding: [1, 0, 0] }), // similarity 1
          createEntry({ embedding: [0, 1, 0] }), // similarity 0
        ];
        await store.add(entries);

        const results = await store.query({ embedding: [1, 0, 0], minSimilarity: 0.5 });
        expect(results).toHaveLength(1);
        expect(results[0].similarity).toBeGreaterThanOrEqual(0.5);
      });

      it('should skip entries without embedding', async () => {
        const entries = [createEntry({ embedding: [1, 0, 0] }), createEntry()]; // no embedding
        await store.add(entries);

        const results = await store.query({ embedding: [1, 0, 0] });
        expect(results).toHaveLength(2);
        expect(results[0].similarity).toBeDefined();
        expect(results[1].similarity).toBeUndefined();
      });
    });

    describe('sorting without embedding', () => {
      it('should sort by createdAt descending', async () => {
        const old = createEntry({ createdAt: new Date('2024-01-01') });
        const recent = createEntry({ createdAt: new Date('2024-06-01') });
        await store.add([old, recent]);

        const results = await store.query({});
        expect(results[0].entry.createdAt.getTime()).toBeGreaterThan(
          results[1].entry.createdAt.getTime(),
        );
      });
    });

    describe('combined filters', () => {
      it('should apply type filter, similarity, and limit together', async () => {
        const entries = [
          createEntry({ type: 'pattern', embedding: [1, 0, 0] }),
          createEntry({ type: 'pattern', embedding: [0.5, 0.5, 0] }),
          createEntry({ type: 'lesson', embedding: [1, 0, 0] }),
          createEntry({ type: 'pattern', embedding: [0, 1, 0] }),
        ];
        await store.add(entries);

        const results = await store.query({
          types: ['pattern'],
          embedding: [1, 0, 0],
          minSimilarity: 0.3,
          limit: 2,
        });

        expect(results).toHaveLength(2);
        expect(results.every(r => r.entry.type === 'pattern')).toBe(true);
        expect(results.every(r => (r.similarity ?? 0) >= 0.3)).toBe(true);
      });
    });
  });

  describe('get', () => {
    beforeEach(async () => {
      await store.initialize();
    });

    it('should return entry by ID', async () => {
      const entry = createEntry();
      await store.add([entry]);

      const result = await store.get(entry.id);
      expect(result).toBeDefined();
      expect(result?.id).toBe(entry.id);
    });

    it('should return undefined for non-existent ID', async () => {
      const result = await store.get('non-existent');
      expect(result).toBeUndefined();
    });
  });

  describe('touch', () => {
    beforeEach(async () => {
      await store.initialize();
    });

    it('should update lastAccessedAt', async () => {
      const entry = createEntry({ lastAccessedAt: new Date('2024-01-01') });
      await store.add([entry]);

      const before = (await store.get(entry.id))?.lastAccessedAt;
      await new Promise(resolve => setTimeout(resolve, 10));
      await store.touch(entry.id);
      const after = (await store.get(entry.id))?.lastAccessedAt;

      expect(after!.getTime()).toBeGreaterThan(before!.getTime());
    });

    it('should not throw for non-existent ID', async () => {
      await expect(store.touch('non-existent')).resolves.not.toThrow();
    });

    it('should preserve other properties', async () => {
      const entry = createEntry({ content: 'Test', type: 'lesson' });
      await store.add([entry]);
      await store.touch(entry.id);

      const result = await store.get(entry.id);
      expect(result?.content).toBe('Test');
      expect(result?.type).toBe('lesson');
    });
  });

  describe('delete', () => {
    beforeEach(async () => {
      await store.initialize();
    });

    it('should delete single entry', async () => {
      const entry = createEntry();
      await store.add([entry]);
      await store.delete([entry.id]);

      expect(await store.count()).toBe(0);
    });

    it('should delete multiple entries', async () => {
      const entries = [createEntry(), createEntry(), createEntry()];
      await store.add(entries);
      await store.delete([entries[0].id, entries[1].id]);

      expect(await store.count()).toBe(1);
    });

    it('should handle empty array', async () => {
      await store.add([createEntry()]);
      await store.delete([]);
      expect(await store.count()).toBe(1);
    });

    it('should ignore non-existent IDs', async () => {
      const entry = createEntry();
      await store.add([entry]);
      await store.delete(['non-existent', entry.id]);

      expect(await store.count()).toBe(0);
    });
  });

  describe('prune', () => {
    beforeEach(async () => {
      await store.initialize();
    });

    it('should delete entries older than threshold', async () => {
      const old = createEntry({ createdAt: new Date('2024-01-01') });
      const recent = createEntry({ createdAt: new Date('2024-12-01') });
      await store.add([old, recent]);

      const deleted = await store.prune(new Date('2024-06-01'));

      expect(deleted).toBe(1);
      expect(await store.count()).toBe(1);
    });

    it('should return count of deleted entries', async () => {
      const entries = [
        createEntry({ createdAt: new Date('2024-01-01') }),
        createEntry({ createdAt: new Date('2024-02-01') }),
        createEntry({ createdAt: new Date('2024-12-01') }),
      ];
      await store.add(entries);

      const deleted = await store.prune(new Date('2024-06-01'));
      expect(deleted).toBe(2);
    });

    it('should return 0 when nothing to prune', async () => {
      const entry = createEntry({ createdAt: new Date('2024-12-01') });
      await store.add([entry]);

      const deleted = await store.prune(new Date('2024-01-01'));
      expect(deleted).toBe(0);
    });

    it('should handle exact boundary date', async () => {
      const date = new Date('2024-06-01');
      const entry = createEntry({ createdAt: date });
      await store.add([entry]);

      // Entry at exact threshold should NOT be deleted (< not <=)
      const deleted = await store.prune(date);
      expect(deleted).toBe(0);
    });
  });

  describe('count', () => {
    beforeEach(async () => {
      await store.initialize();
    });

    it('should return 0 for empty store', async () => {
      expect(await store.count()).toBe(0);
    });

    it('should return correct count after additions', async () => {
      await store.add([createEntry(), createEntry()]);
      expect(await store.count()).toBe(2);
    });

    it('should return correct count after deletions', async () => {
      const entry = createEntry();
      await store.add([entry, createEntry()]);
      await store.delete([entry.id]);
      expect(await store.count()).toBe(1);
    });
  });

  describe('isAvailable', () => {
    it('should return true before initialization', async () => {
      expect(await store.isAvailable()).toBe(true);
    });

    it('should return true after initialization', async () => {
      await store.initialize();
      expect(await store.isAvailable()).toBe(true);
    });

    it('should return true after close', async () => {
      await store.initialize();
      await store.close();
      expect(await store.isAvailable()).toBe(true);
    });
  });

  describe('close', () => {
    it('should clear all entries', async () => {
      await store.initialize();
      await store.add([createEntry(), createEntry()]);
      await store.close();

      // Need to reinitialize to query
      await store.initialize();
      expect(await store.count()).toBe(0);
    });

    it('should allow reinitialization after close', async () => {
      await store.initialize();
      await store.close();
      await store.initialize();
      await store.add([createEntry()]);

      expect(await store.count()).toBe(1);
    });
  });

  describe('getAll', () => {
    beforeEach(async () => {
      await store.initialize();
    });

    it('should return empty array for empty store', () => {
      expect(store.getAll()).toEqual([]);
    });

    it('should return all entries', async () => {
      const entries = [createEntry(), createEntry(), createEntry()];
      await store.add(entries);

      const all = store.getAll();
      expect(all).toHaveLength(3);
    });
  });
});

describe('MemoryContextStore with LRU eviction', () => {
  it('should evict oldest entries when over maxEntries', async () => {
    const store = new MemoryContextStore({ maxEntries: 3 });
    await store.initialize();

    // Add entries with staggered access times
    const old1 = createEntry({ lastAccessedAt: new Date('2024-01-01') });
    const old2 = createEntry({ lastAccessedAt: new Date('2024-02-01') });
    const recent1 = createEntry({ lastAccessedAt: new Date('2024-06-01') });
    const recent2 = createEntry({ lastAccessedAt: new Date('2024-07-01') });

    await store.add([old1, old2, recent1, recent2]);

    // Should have evicted the oldest entry (old1)
    expect(await store.count()).toBe(3);
    expect(await store.get(old1.id)).toBeUndefined();
    expect(await store.get(old2.id)).toBeDefined();
    expect(await store.get(recent1.id)).toBeDefined();
    expect(await store.get(recent2.id)).toBeDefined();
  });

  it('should not evict when under maxEntries', async () => {
    const store = new MemoryContextStore({ maxEntries: 5 });
    await store.initialize();

    const entries = [createEntry(), createEntry(), createEntry()];
    await store.add(entries);

    expect(await store.count()).toBe(3);
  });

  it('should not evict when maxEntries is 0 (unlimited)', async () => {
    const store = new MemoryContextStore({ maxEntries: 0 });
    await store.initialize();

    const entries = Array.from({ length: 100 }, () => createEntry());
    await store.add(entries);

    expect(await store.count()).toBe(100);
  });

  it('should not evict when maxEntries is not set', async () => {
    const store = new MemoryContextStore();
    await store.initialize();

    const entries = Array.from({ length: 100 }, () => createEntry());
    await store.add(entries);

    expect(await store.count()).toBe(100);
  });

  it('should evict multiple entries to reach maxEntries', async () => {
    const store = new MemoryContextStore({ maxEntries: 2 });
    await store.initialize();

    const entries = [
      createEntry({ lastAccessedAt: new Date('2024-01-01') }),
      createEntry({ lastAccessedAt: new Date('2024-02-01') }),
      createEntry({ lastAccessedAt: new Date('2024-03-01') }),
      createEntry({ lastAccessedAt: new Date('2024-04-01') }),
      createEntry({ lastAccessedAt: new Date('2024-05-01') }),
    ];

    await store.add(entries);

    // Should keep only the 2 most recently accessed
    expect(await store.count()).toBe(2);
    expect(await store.get(entries[3].id)).toBeDefined();
    expect(await store.get(entries[4].id)).toBeDefined();
  });

  it('should update LRU order when entry is touched', async () => {
    const store = new MemoryContextStore({ maxEntries: 2 });
    await store.initialize();

    const old = createEntry({ lastAccessedAt: new Date('2024-01-01') });
    const recent = createEntry({ lastAccessedAt: new Date('2024-06-01') });

    await store.add([old, recent]);

    // Touch the old entry to make it "recent"
    await store.touch(old.id);

    // Add a new entry - should evict 'recent' (now the oldest by access time)
    const newest = createEntry({ lastAccessedAt: new Date('2024-07-01') });
    await store.add([newest]);

    expect(await store.count()).toBe(2);
    expect(await store.get(old.id)).toBeDefined(); // Kept because touched
    expect(await store.get(newest.id)).toBeDefined();
    expect(await store.get(recent.id)).toBeUndefined(); // Evicted
  });
});

describe('createContextStore', () => {
  it('should create MemoryContextStore by default', () => {
    const store = createContextStore({ enabled: true, provider: 'memory' });
    expect(store.name).toBe('memory');
  });

  it('should create ChromaDBContextStore when configured', () => {
    const store = createContextStore({
      enabled: true,
      provider: 'chromadb',
      chromadb: { persistDir: '/tmp/test' },
    });
    expect(store.name).toBe('chromadb');
  });

  it('should fallback to memory when chromadb config missing', () => {
    const store = createContextStore({ enabled: true, provider: 'chromadb' });
    expect(store.name).toBe('memory');
  });
});

describe('ChromaDBContextStore', () => {
  describe('constructor', () => {
    it('should use default collection name', () => {
      const store = new ChromaDBContextStore({ persistDir: '/tmp/test' });
      expect(store.name).toBe('chromadb');
    });

    it('should accept custom collection name', () => {
      const store = new ChromaDBContextStore({
        persistDir: '/tmp/test',
        collectionName: 'custom-collection',
      });
      expect(store.name).toBe('chromadb');
    });

    it('should accept custom host and port', () => {
      const store = new ChromaDBContextStore({
        persistDir: '/tmp/test',
        host: 'chroma.example.com',
        port: 9000,
      });
      expect(store.name).toBe('chromadb');
    });
  });

  describe('initialization', () => {
    it('should fail when ChromaDB server is not available', async () => {
      const store = new ChromaDBContextStore({
        persistDir: '/tmp/test',
        host: 'localhost',
        port: 19999, // Non-existent port
      });

      await expect(store.initialize()).rejects.toThrow(/Failed to connect to ChromaDB/);
    });

    it('should report not available when not initialized', async () => {
      const store = new ChromaDBContextStore({ persistDir: '/tmp/test' });
      expect(await store.isAvailable()).toBe(false);
    });
  });

  describe('operations without initialization', () => {
    it('should throw on add without initialization', async () => {
      const store = new ChromaDBContextStore({ persistDir: '/tmp/test' });
      const entry = createEntry({ embedding: [0.1, 0.2, 0.3] });
      await expect(store.add([entry])).rejects.toThrow('not initialized');
    });

    it('should throw on query without initialization', async () => {
      const store = new ChromaDBContextStore({ persistDir: '/tmp/test' });
      await expect(store.query({})).rejects.toThrow('not initialized');
    });

    it('should throw on get without initialization', async () => {
      const store = new ChromaDBContextStore({ persistDir: '/tmp/test' });
      await expect(store.get('some-id')).rejects.toThrow('not initialized');
    });

    it('should throw on touch without initialization', async () => {
      const store = new ChromaDBContextStore({ persistDir: '/tmp/test' });
      await expect(store.touch('some-id')).rejects.toThrow('not initialized');
    });

    it('should throw on delete without initialization', async () => {
      const store = new ChromaDBContextStore({ persistDir: '/tmp/test' });
      await expect(store.delete(['some-id'])).rejects.toThrow('not initialized');
    });

    it('should throw on prune without initialization', async () => {
      const store = new ChromaDBContextStore({ persistDir: '/tmp/test' });
      await expect(store.prune(new Date())).rejects.toThrow('not initialized');
    });

    it('should throw on count without initialization', async () => {
      const store = new ChromaDBContextStore({ persistDir: '/tmp/test' });
      await expect(store.count()).rejects.toThrow('not initialized');
    });
  });

  describe('close', () => {
    it('should reset state on close', async () => {
      const store = new ChromaDBContextStore({ persistDir: '/tmp/test' });
      await store.close();
      expect(await store.isAvailable()).toBe(false);
    });
  });
});
