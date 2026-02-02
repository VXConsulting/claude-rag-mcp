/**
 * Provider-specific error types - Dev Infrastructure
 */
import { DevFactoryError } from './base.js';
/** Thrown when a provider call times out */
export class ProviderTimeoutError extends DevFactoryError {
    provider;
    model;
    timeoutMs;
    constructor(provider, model, timeoutMs) {
        super(`${provider}/${model} timed out after ${timeoutMs}ms`, 'PROVIDER_TIMEOUT');
        this.provider = provider;
        this.model = model;
        this.timeoutMs = timeoutMs;
        this.name = 'ProviderTimeoutError';
    }
}
/** Thrown when a provider CLI is not available on the system */
export class ProviderUnavailableError extends DevFactoryError {
    provider;
    constructor(provider) {
        super(`Provider '${provider}' is not available`, 'PROVIDER_UNAVAILABLE');
        this.provider = provider;
        this.name = 'ProviderUnavailableError';
    }
}
/** Thrown when a model is not supported by a provider */
export class ModelNotSupportedError extends DevFactoryError {
    provider;
    model;
    supportedModels;
    constructor(provider, model, supportedModels) {
        super(`Model '${model}' is not supported by ${provider}. Supported: ${supportedModels.join(', ')}`, 'MODEL_NOT_SUPPORTED');
        this.provider = provider;
        this.model = model;
        this.supportedModels = supportedModels;
        this.name = 'ModelNotSupportedError';
    }
}
//# sourceMappingURL=provider-errors.js.map