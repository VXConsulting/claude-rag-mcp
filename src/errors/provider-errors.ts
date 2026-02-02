/**
 * Provider-specific error types - Dev Infrastructure
 */

import type { ProviderName, ModelName } from '../types/models.js';
import { DevFactoryError } from './base.js';

/** Thrown when a provider call times out */
export class ProviderTimeoutError extends DevFactoryError {
  constructor(
    public readonly provider: ProviderName,
    public readonly model: ModelName,
    public readonly timeoutMs: number,
  ) {
    super(
      `${provider}/${model} timed out after ${timeoutMs}ms`,
      'PROVIDER_TIMEOUT',
    );
    this.name = 'ProviderTimeoutError';
  }
}

/** Thrown when a provider CLI is not available on the system */
export class ProviderUnavailableError extends DevFactoryError {
  constructor(public readonly provider: ProviderName) {
    super(`Provider '${provider}' is not available`, 'PROVIDER_UNAVAILABLE');
    this.name = 'ProviderUnavailableError';
  }
}

/** Thrown when a model is not supported by a provider */
export class ModelNotSupportedError extends DevFactoryError {
  constructor(
    public readonly provider: ProviderName,
    public readonly model: ModelName,
    public readonly supportedModels: ModelName[],
  ) {
    super(
      `Model '${model}' is not supported by ${provider}. Supported: ${supportedModels.join(', ')}`,
      'MODEL_NOT_SUPPORTED',
    );
    this.name = 'ModelNotSupportedError';
  }
}

