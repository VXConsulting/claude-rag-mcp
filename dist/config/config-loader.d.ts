import type { DevFactoryConfig } from './config.interface.js';
/** Parse YAML string into DevFactoryConfig. Returns default on error. */
export declare function parseConfigYaml(content: string): DevFactoryConfig;
/** Deep merge two configs. Local overrides base at leaf level. */
export declare function mergeConfigs(base: DevFactoryConfig, local: DevFactoryConfig | undefined): DevFactoryConfig;
/** Load config from a project directory. Reads .dev-factory.yml + .dev-factory.local.yml. */
export declare function loadConfig(projectDir: string): DevFactoryConfig;
//# sourceMappingURL=config-loader.d.ts.map