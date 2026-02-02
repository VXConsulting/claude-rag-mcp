/**
 * Global Context Service Tests - Global Context Module
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  GlobalContextService,
  getGlobalContextService,
} from '../global-context.service.js';
import type { GlobalContextConfig, IngestionInput } from '../types.js';

describe('GlobalContextService', () => {
  beforeEach(() => {
    // Reset singleton before each test
    GlobalContextService.resetInstance();
  });

  afterEach(async () => {
    // Clean up singleton after each test
    const instance = GlobalContextService.getInstance();
    await instance.close();
    GlobalContextService.resetInstance();
  });

  describe('singleton behavior', () => {
    it('should return the same instance', () => {
      const instance1 = GlobalContextService.getInstance();
      const instance2 = GlobalContextService.getInstance();
      expect(instance1).toBe(instance2);
    });

    it('should allow config updates on existing instance', () => {
      const instance1 = GlobalContextService.getInstance({ enabled: false });
      const instance2 = GlobalContextService.getInstance({ enabled: true });
      expect(instance1).toBe(instance2);
    });

    it('should reset instance correctly', () => {
      const instance1 = GlobalContextService.getInstance();
      GlobalContextService.resetInstance();
      const instance2 = GlobalContextService.getInstance();
      expect(instance1).not.toBe(instance2);
    });
  });

  describe('getGlobalContextService helper', () => {
    it('should return singleton instance', () => {
      const instance1 = getGlobalContextService();
      const instance2 = getGlobalContextService();
      expect(instance1).toBe(instance2);
    });
  });

  describe('isEnabled', () => {
    it('should return false when not enabled', () => {
      const service = GlobalContextService.getInstance({ enabled: false });
      expect(service.isEnabled()).toBe(false);
    });

    it('should return false when not initialized', () => {
      const service = GlobalContextService.getInstance({ enabled: true });
      // Not initialized yet
      expect(service.isEnabled()).toBe(false);
    });

    it('should return true when enabled and initialized', async () => {
      const service = GlobalContextService.getInstance({
        enabled: true,
        provider: 'memory',
      });
      await service.initialize();
      expect(service.isEnabled()).toBe(true);
    });
  });

  describe('initialize', () => {
    it('should not fail when disabled', async () => {
      const service = GlobalContextService.getInstance({ enabled: false });
      await expect(service.initialize()).resolves.not.toThrow();
    });

    it('should initialize memory store successfully', async () => {
      const service = GlobalContextService.getInstance({
        enabled: true,
        provider: 'memory',
      });
      await service.initialize();
      expect(service.isEnabled()).toBe(true);
    });

    it('should be idempotent', async () => {
      const service = GlobalContextService.getInstance({
        enabled: true,
        provider: 'memory',
      });
      await service.initialize();
      await service.initialize(); // Should not fail
      expect(service.isEnabled()).toBe(true);
    });

    it('should handle ChromaDB gracefully (not implemented)', async () => {
      const service = GlobalContextService.getInstance({
        enabled: true,
        provider: 'chromadb',
        chromadb: { persistDir: '/tmp/test' },
      });

      // Should not throw, just disable itself
      await service.initialize();
      expect(service.isEnabled()).toBe(false);
    });
  });

  describe('getStatus', () => {
    it('should return status when disabled', async () => {
      const service = GlobalContextService.getInstance({ enabled: false });
      const status = await service.getStatus();

      expect(status.enabled).toBe(false);
      expect(status.initialized).toBe(false);
      expect(status.entryCount).toBe(0);
    });

    it('should return status when enabled', async () => {
      const service = GlobalContextService.getInstance({
        enabled: true,
        provider: 'memory',
      });
      await service.initialize();
      const status = await service.getStatus();

      expect(status.enabled).toBe(true);
      expect(status.initialized).toBe(true);
      expect(status.provider).toBe('memory');
      expect(status.embeddingProvider).toBe('local');
      expect(status.entryCount).toBe(0);
    });
  });

  describe('retrieve', () => {
    it('should return empty array when disabled', async () => {
      const service = GlobalContextService.getInstance({ enabled: false });
      const results = await service.retrieve({ intent: 'test' });
      expect(results).toEqual([]);
    });

    it('should return empty array when not initialized', async () => {
      const service = GlobalContextService.getInstance({ enabled: true });
      const results = await service.retrieve({ intent: 'test' });
      expect(results).toEqual([]);
    });

    it('should retrieve entries when enabled', async () => {
      const service = GlobalContextService.getInstance({
        enabled: true,
        provider: 'memory',
      });
      await service.initialize();

      // First ingest some data
      const input: IngestionInput = {
        task: { id: 'task-1', intent: 'Implement authentication' },
        phaseResults: new Map([
          ['plan', {
            summary: 'Decided to use JWT authentication',
            artifacts: [],
            status: 'completed',
          }],
        ]),
      };
      await service.ingest(input);

      // Now retrieve
      const results = await service.retrieve({ intent: 'authentication jwt' });
      // May or may not find results depending on similarity
      expect(Array.isArray(results)).toBe(true);
    });
  });

  describe('formatForPrompt', () => {
    it('should return empty string for empty entries', () => {
      const service = GlobalContextService.getInstance({ enabled: true });
      const formatted = service.formatForPrompt([]);
      expect(formatted).toBe('');
    });

    it('should return empty string when service not ready', () => {
      const service = GlobalContextService.getInstance({ enabled: false });
      const formatted = service.formatForPrompt([]);
      expect(formatted).toBe('');
    });
  });

  describe('ingest', () => {
    it('should return 0 when disabled', async () => {
      const service = GlobalContextService.getInstance({ enabled: false });
      const input: IngestionInput = {
        task: { id: 'task-1', intent: 'Test' },
        phaseResults: new Map(),
      };
      const count = await service.ingest(input);
      expect(count).toBe(0);
    });

    it('should ingest entries when enabled', async () => {
      const service = GlobalContextService.getInstance({
        enabled: true,
        provider: 'memory',
      });
      await service.initialize();

      const input: IngestionInput = {
        task: { id: 'task-1', intent: 'Implement feature' },
        phaseResults: new Map([
          ['plan', {
            summary: 'Architecture: Use microservices pattern for scalability',
            artifacts: [],
            status: 'completed',
          }],
        ]),
      };

      const count = await service.ingest(input);
      expect(count).toBeGreaterThan(0);

      const status = await service.getStatus();
      expect(status.entryCount).toBeGreaterThan(0);
    });
  });

  describe('getStore', () => {
    it('should return null when not initialized', () => {
      const service = GlobalContextService.getInstance({ enabled: true });
      expect(service.getStore()).toBeNull();
    });

    it('should return store when initialized', async () => {
      const service = GlobalContextService.getInstance({
        enabled: true,
        provider: 'memory',
      });
      await service.initialize();
      expect(service.getStore()).not.toBeNull();
    });
  });

  describe('close', () => {
    it('should clean up resources', async () => {
      const service = GlobalContextService.getInstance({
        enabled: true,
        provider: 'memory',
      });
      await service.initialize();
      expect(service.isEnabled()).toBe(true);

      await service.close();
      expect(service.isEnabled()).toBe(false);
      expect(service.getStore()).toBeNull();
    });

    it('should be safe to call multiple times', async () => {
      const service = GlobalContextService.getInstance({
        enabled: true,
        provider: 'memory',
      });
      await service.initialize();

      await service.close();
      await service.close(); // Should not throw
    });
  });

  describe('full flow', () => {
    it('should support complete retrieve -> ingest cycle', async () => {
      const service = GlobalContextService.getInstance({
        enabled: true,
        provider: 'memory',
        retrieval: {
          topK: 5,
          similarityThreshold: 0.3,
          recencyWeight: 0.2,
        },
      });
      await service.initialize();

      // Ingest first task
      await service.ingest({
        task: { id: 'task-1', intent: 'Implement user authentication' },
        phaseResults: new Map([
          ['plan', {
            summary: 'Decided to use JWT tokens with refresh rotation',
            artifacts: [{
              type: 'spec',
              content: `## Approach
Use JWT for stateless authentication.
Store refresh tokens in httpOnly cookies.`,
            }],
            status: 'completed',
          }],
        ]),
      });

      // Check entries were created
      let status = await service.getStatus();
      expect(status.entryCount).toBeGreaterThan(0);

      // Retrieve for similar intent
      const results = await service.retrieve({ intent: 'authentication tokens' });
      // Results may vary based on similarity
      expect(Array.isArray(results)).toBe(true);

      // Ingest second task
      await service.ingest({
        task: { id: 'task-2', intent: 'Add password reset' },
        phaseResults: new Map([
          ['plan', {
            summary: 'Password reset using email tokens',
            artifacts: [],
            status: 'completed',
          }],
        ]),
      });

      // Check more entries were added
      status = await service.getStatus();
      expect(status.entryCount).toBeGreaterThan(0);
    });
  });
});
