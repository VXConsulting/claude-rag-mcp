/**
 * Provider-specific error types - Dev Infrastructure
 */
import type { ProviderName, ModelName } from '../types/models.js';
import { DevFactoryError } from './base.js';
/** Thrown when a provider call times out */
export declare class ProviderTimeoutError extends DevFactoryError {
    readonly provider: ProviderName;
    readonly model: ModelName;
    readonly timeoutMs: number;
    constructor(provider: ProviderName, model: ModelName, timeoutMs: number);
}
/** Thrown when a provider CLI is not available on the system */
export declare class ProviderUnavailableError extends DevFactoryError {
    readonly provider: ProviderName;
    constructor(provider: ProviderName);
}
/** Thrown when a model is not supported by a provider */
export declare class ModelNotSupportedError extends DevFactoryError {
    readonly provider: ProviderName;
    readonly model: ModelName;
    readonly supportedModels: ModelName[];
    constructor(provider: ProviderName, model: ModelName, supportedModels: ModelName[]);
}
//# sourceMappingURL=provider-errors.d.ts.map