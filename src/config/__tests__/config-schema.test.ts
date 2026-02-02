import { describe, it, expect } from 'vitest';
import { devFactoryConfigSchema } from '../config-schema.js';

describe('devFactoryConfigSchema', () => {
  it('should accept a minimal valid config', () => {
    const result = devFactoryConfigSchema.safeParse({ version: 1 });
    expect(result.success).toBe(true);
  });

  it('should accept a full valid config', () => {
    const result = devFactoryConfigSchema.safeParse({
      version: 1,
      quality: {
        preCommit: { lint: true, typeCheck: true },
        prePush: { tests: 'required', coverageMin: 80 },
        security: { noSecrets: true, dependencyAudit: 'weekly' },
      },
      conventions: {
        commits: 'conventional',
        testFramework: 'vitest',
        language: 'typescript',
      },
    });
    expect(result.success).toBe(true);
  });

  it('should reject version other than 1', () => {
    const result = devFactoryConfigSchema.safeParse({ version: 2 });
    expect(result.success).toBe(false);
  });

  it('should reject coverageMin > 100', () => {
    const result = devFactoryConfigSchema.safeParse({
      version: 1,
      quality: { prePush: { coverageMin: 150 } },
    });
    expect(result.success).toBe(false);
  });

  it('should reject coverageMin < 0', () => {
    const result = devFactoryConfigSchema.safeParse({
      version: 1,
      quality: { prePush: { coverageMin: -10 } },
    });
    expect(result.success).toBe(false);
  });

  it('should reject invalid tests value', () => {
    const result = devFactoryConfigSchema.safeParse({
      version: 1,
      quality: { prePush: { tests: 'always' } },
    });
    expect(result.success).toBe(false);
  });

  it('should reject invalid dependencyAudit value', () => {
    const result = devFactoryConfigSchema.safeParse({
      version: 1,
      quality: { security: { dependencyAudit: 'monthly' } },
    });
    expect(result.success).toBe(false);
  });

  it('should accept config with only quality section', () => {
    const result = devFactoryConfigSchema.safeParse({
      version: 1,
      quality: { prePush: { tests: 'off' } },
    });
    expect(result.success).toBe(true);
  });

  it('should accept config with only conventions section', () => {
    const result = devFactoryConfigSchema.safeParse({
      version: 1,
      conventions: { commits: 'conventional', testFramework: 'vitest' },
    });
    expect(result.success).toBe(true);
  });

  it('should report issues on invalid config', () => {
    const result = devFactoryConfigSchema.safeParse({
      version: 1,
      quality: { prePush: { coverageMin: 200 } },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.length).toBeGreaterThan(0);
    }
  });

  it('should accept orchestration config', () => {
    const result = devFactoryConfigSchema.safeParse({
      version: 1,
      orchestration: {
        mode: 'autonomous',
        phases: {
          plan: { checkpoint: 'required' },
        },
      },
    });
    expect(result.success).toBe(true);
  });

  it('should accept globalContext config', () => {
    const result = devFactoryConfigSchema.safeParse({
      version: 1,
      globalContext: {
        enabled: true,
        provider: 'memory',
        autoInject: { enabled: true, topK: 5 },
      },
    });
    expect(result.success).toBe(true);
  });

  it('should accept learning config', () => {
    const result = devFactoryConfigSchema.safeParse({
      version: 1,
      learning: {
        enabled: true,
        failureDB: { maxFailures: 500, retentionDays: 30 },
      },
    });
    expect(result.success).toBe(true);
  });
});
