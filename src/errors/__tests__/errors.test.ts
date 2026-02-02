import { describe, it, expect } from 'vitest';
import { DevFactoryError } from '../base.js';
import {
  ProviderTimeoutError,
  ProviderUnavailableError,
  ModelNotSupportedError,
} from '../provider-errors.js';

describe('DevFactoryError', () => {
  it('should have a code property', () => {
    const err = new DevFactoryError('test', 'TEST_CODE');
    expect(err.code).toBe('TEST_CODE');
    expect(err.message).toBe('test');
    expect(err.name).toBe('DevFactoryError');
  });

  it('should be an instance of Error', () => {
    const err = new DevFactoryError('test', 'CODE');
    expect(err).toBeInstanceOf(Error);
  });
});

describe('ProviderTimeoutError', () => {
  it('should carry provider, model, and timeout metadata', () => {
    const err = new ProviderTimeoutError('claude', 'sonnet', 120000);
    expect(err.provider).toBe('claude');
    expect(err.model).toBe('sonnet');
    expect(err.timeoutMs).toBe(120000);
    expect(err.code).toBe('PROVIDER_TIMEOUT');
    expect(err.name).toBe('ProviderTimeoutError');
  });

  it('should extend DevFactoryError', () => {
    const err = new ProviderTimeoutError('gemini', 'flash', 5000);
    expect(err).toBeInstanceOf(DevFactoryError);
    expect(err).toBeInstanceOf(Error);
  });

  it('should include provider and model in message', () => {
    const err = new ProviderTimeoutError('claude', 'haiku', 10000);
    expect(err.message).toContain('claude');
    expect(err.message).toContain('haiku');
    expect(err.message).toContain('10000');
  });
});

describe('ProviderUnavailableError', () => {
  it('should carry provider name', () => {
    const err = new ProviderUnavailableError('mistral');
    expect(err.provider).toBe('mistral');
    expect(err.code).toBe('PROVIDER_UNAVAILABLE');
    expect(err.name).toBe('ProviderUnavailableError');
  });

  it('should extend DevFactoryError', () => {
    const err = new ProviderUnavailableError('claude');
    expect(err).toBeInstanceOf(DevFactoryError);
  });
});

describe('ModelNotSupportedError', () => {
  it('should carry provider, model, and supported models', () => {
    const err = new ModelNotSupportedError('gemini', 'opus', ['flash', 'pro']);
    expect(err.provider).toBe('gemini');
    expect(err.model).toBe('opus');
    expect(err.supportedModels).toEqual(['flash', 'pro']);
    expect(err.code).toBe('MODEL_NOT_SUPPORTED');
    expect(err.name).toBe('ModelNotSupportedError');
  });

  it('should include supported models in message', () => {
    const err = new ModelNotSupportedError('gemini', 'opus', ['flash', 'pro']);
    expect(err.message).toContain('flash');
    expect(err.message).toContain('pro');
  });
});

// Note: PromptExecutionError was removed with facade.js in v0.20.0
// The facade pattern has been replaced by direct MCP tool usage
