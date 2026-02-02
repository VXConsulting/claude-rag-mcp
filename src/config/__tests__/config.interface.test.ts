import { describe, it, expect } from 'vitest';
import type { DevFactoryConfig, QualityConfig, ConventionsConfig } from '../config.interface.js';

describe('DevFactoryConfig interface', () => {
  it('should accept a minimal config', () => {
    const config: DevFactoryConfig = { version: 1 };
    expect(config.version).toBe(1);
  });

  it('should accept a full config', () => {
    const config: DevFactoryConfig = {
      version: 1,
      quality: {
        preCommit: { lint: true, typeCheck: true },
        prePush: { tests: 'required', coverageMin: 80 },
        security: { noSecrets: true, dependencyAudit: 'weekly' },
      },
      conventions: {
        commits: 'conventional+gitmoji',
        testFramework: 'vitest',
        language: 'typescript',
      },
    };
    expect(config.version).toBe(1);
    expect(config.quality?.prePush?.tests).toBe('required');
    expect(config.conventions?.testFramework).toBe('vitest');
  });

  it('should accept partial quality config', () => {
    const config: DevFactoryConfig = {
      version: 1,
      quality: {
        security: { noSecrets: true },
      },
    };
    expect(config.quality?.security?.noSecrets).toBe(true);
    expect(config.quality?.prePush).toBeUndefined();
  });

  it('should accept orchestration config', () => {
    const config: DevFactoryConfig = {
      version: 1,
      orchestration: {
        mode: 'autonomous',
        phases: {
          plan: { checkpoint: 'required' },
          build: { checkpoint: 'optional' },
        },
      },
    };
    expect(config.orchestration?.mode).toBe('autonomous');
    expect(config.orchestration?.phases?.plan?.checkpoint).toBe('required');
  });

  it('should accept globalContext config', () => {
    const config: DevFactoryConfig = {
      version: 1,
      globalContext: {
        enabled: true,
        provider: 'memory',
        autoInject: { enabled: true, topK: 5, types: ['architecture', 'lesson'] },
      },
    };
    expect(config.globalContext?.enabled).toBe(true);
    expect(config.globalContext?.autoInject?.topK).toBe(5);
  });

  it('should accept learning config', () => {
    const config: DevFactoryConfig = {
      version: 1,
      learning: {
        enabled: true,
        failureDB: {
          maxFailures: 1000,
          retentionDays: 90,
        },
        processor: {
          processingInterval: 60000,
          batchSize: 5,
        },
      },
    };
    expect(config.learning?.enabled).toBe(true);
    expect(config.learning?.failureDB?.maxFailures).toBe(1000);
  });
});
