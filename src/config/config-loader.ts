import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import yaml from 'js-yaml';
import type { DevFactoryConfig } from './config.interface.js';
import { devFactoryConfigSchema } from './config-schema.js';

const DEFAULT_CONFIG: DevFactoryConfig = { version: 1 };
const CONFIG_FILE = '.dev-factory.yml';
const LOCAL_CONFIG_FILE = '.dev-factory.local.yml';

/** Parse YAML string into DevFactoryConfig. Returns default on error. */
export function parseConfigYaml(content: string): DevFactoryConfig {
  if (!content.trim()) return { ...DEFAULT_CONFIG };

  try {
    const parsed = yaml.load(content) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_CONFIG };
    if (parsed.version !== 1) return { ...DEFAULT_CONFIG };

    const result = devFactoryConfigSchema.safeParse(parsed);
    if (result.success) {
      return result.data;
    }

    // Validation failed -- log warnings and return default
    for (const issue of result.error.issues) {
      console.warn(`Config validation: ${issue.path.join('.')}: ${issue.message}`);
    }
    return { ...DEFAULT_CONFIG };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

/** Deep merge two configs. Local overrides base at leaf level. */
export function mergeConfigs(
  base: DevFactoryConfig,
  local: DevFactoryConfig | undefined,
): DevFactoryConfig {
  if (!local) return base;

  return {
    version: 1,
    quality: mergeSection(base.quality, local.quality),
    conventions: mergeSection(base.conventions, local.conventions),
    globalContext: mergeSection(base.globalContext, local.globalContext),
    learning: mergeSection(base.learning, local.learning),
  };
}

function mergeSection<T extends object>(
  base: T | undefined,
  override: T | undefined,
): T | undefined {
  if (!base && !override) return undefined;
  if (!base) return override;
  if (!override) return base;

  const result = { ...base };
  for (const key of Object.keys(override) as (keyof T)[]) {
    const baseVal = base[key];
    const overVal = override[key];
    if (
      overVal !== undefined &&
      typeof overVal === 'object' &&
      overVal !== null &&
      !Array.isArray(overVal) &&
      typeof baseVal === 'object' &&
      baseVal !== null
    ) {
      result[key] = mergeSection(
        baseVal as Record<string, unknown>,
        overVal as Record<string, unknown>,
      ) as T[keyof T];
    } else if (overVal !== undefined) {
      result[key] = overVal;
    }
  }
  return result;
}

/** Load config from a project directory. Reads .dev-factory.yml + .dev-factory.local.yml. */
export function loadConfig(projectDir: string): DevFactoryConfig {
  const basePath = join(projectDir, CONFIG_FILE);
  const localPath = join(projectDir, LOCAL_CONFIG_FILE);

  const base = existsSync(basePath)
    ? parseConfigYaml(readFileSync(basePath, 'utf-8'))
    : { ...DEFAULT_CONFIG };

  const local = existsSync(localPath)
    ? parseConfigYaml(readFileSync(localPath, 'utf-8'))
    : undefined;

  return mergeConfigs(base, local);
}
