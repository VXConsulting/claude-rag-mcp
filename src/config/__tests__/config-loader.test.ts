import { describe, it, expect } from 'vitest';
import { loadConfig, mergeConfigs, parseConfigYaml } from '../config-loader.js';
import type { DevFactoryConfig } from '../config.interface.js';

describe('parseConfigYaml', () => {
  it('should parse valid YAML into DevFactoryConfig', () => {
    const yaml = `
version: 1
quality:
  prePush:
    tests: required
    coverageMin: 80
`;
    const config = parseConfigYaml(yaml);
    expect(config.version).toBe(1);
    expect(config.quality?.prePush?.tests).toBe('required');
    expect(config.quality?.prePush?.coverageMin).toBe(80);
  });

  it('should return default config for empty YAML', () => {
    const config = parseConfigYaml('');
    expect(config.version).toBe(1);
  });

  it('should return default config for invalid YAML', () => {
    const config = parseConfigYaml(': invalid: [yaml');
    expect(config.version).toBe(1);
  });

  it('should reject unsupported version', () => {
    const yaml = 'version: 99';
    const config = parseConfigYaml(yaml);
    expect(config.version).toBe(1);
  });

  it('should return default config for invalid coverageMin value', () => {
    const yaml = `
version: 1
quality:
  prePush:
    coverageMin: 200
`;
    const config = parseConfigYaml(yaml);
    expect(config.version).toBe(1);
    expect(config.quality).toBeUndefined();
  });

  it('should parse globalContext config', () => {
    const yaml = `
version: 1
globalContext:
  enabled: true
  provider: memory
  autoInject:
    enabled: true
    topK: 5
`;
    const config = parseConfigYaml(yaml);
    expect(config.globalContext?.enabled).toBe(true);
    expect(config.globalContext?.provider).toBe('memory');
    expect(config.globalContext?.autoInject?.topK).toBe(5);
  });

  it('should parse learning config', () => {
    const yaml = `
version: 1
learning:
  enabled: true
  failureDB:
    dbPath: .dev-factory/failures.db
    retentionDays: 30
`;
    const config = parseConfigYaml(yaml);
    expect(config.learning?.enabled).toBe(true);
    expect(config.learning?.failureDB?.dbPath).toBe('.dev-factory/failures.db');
    expect(config.learning?.failureDB?.retentionDays).toBe(30);
  });
});

describe('mergeConfigs', () => {
  it('should return base when no override', () => {
    const base: DevFactoryConfig = {
      version: 1,
      quality: { prePush: { tests: 'required' } },
    };
    const result = mergeConfigs(base, undefined);
    expect(result.quality?.prePush?.tests).toBe('required');
  });

  it('should override quality settings', () => {
    const base: DevFactoryConfig = {
      version: 1,
      quality: { prePush: { tests: 'required', coverageMin: 80 } },
    };
    const local: DevFactoryConfig = {
      version: 1,
      quality: { prePush: { tests: 'off' } },
    };
    const result = mergeConfigs(base, local);
    expect(result.quality?.prePush?.tests).toBe('off');
    expect(result.quality?.prePush?.coverageMin).toBe(80);
  });

  it('should add local-only sections', () => {
    const base: DevFactoryConfig = { version: 1 };
    const local: DevFactoryConfig = {
      version: 1,
      quality: { security: { noSecrets: true } },
    };
    const result = mergeConfigs(base, local);
    expect(result.quality?.security?.noSecrets).toBe(true);
  });

  it('should merge globalContext config', () => {
    const base: DevFactoryConfig = {
      version: 1,
      globalContext: { enabled: true, provider: 'memory' },
    };
    const local: DevFactoryConfig = {
      version: 1,
      globalContext: { autoInject: { enabled: true, topK: 10 } },
    };
    const result = mergeConfigs(base, local);
    expect(result.globalContext?.enabled).toBe(true);
    expect(result.globalContext?.autoInject?.topK).toBe(10);
  });

  it('should merge learning config', () => {
    const base: DevFactoryConfig = {
      version: 1,
      learning: { enabled: true },
    };
    const local: DevFactoryConfig = {
      version: 1,
      learning: { failureDB: { retentionDays: 60 } },
    };
    const result = mergeConfigs(base, local);
    expect(result.learning?.enabled).toBe(true);
    expect(result.learning?.failureDB?.retentionDays).toBe(60);
  });
});

describe('loadConfig', () => {
  it('should return default config when no files exist', () => {
    const config = loadConfig('/nonexistent/path');
    expect(config.version).toBe(1);
    expect(config.quality).toBeUndefined();
  });
});
