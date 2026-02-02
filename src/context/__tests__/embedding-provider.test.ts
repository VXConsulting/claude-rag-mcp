/**
 * Unit tests for LocalEmbeddingProvider and cosineSimilarity
 */

import { describe, it, expect } from 'vitest';
import {
  LocalEmbeddingProvider,
  OpenAIEmbeddingProvider,
  MistralEmbeddingProvider,
  cosineSimilarity,
  createEmbeddingProvider,
} from '../embedding-provider.js';

describe('LocalEmbeddingProvider', () => {
  describe('constructor', () => {
    it('should use default dimension of 128', () => {
      const provider = new LocalEmbeddingProvider();
      expect(provider.dimension).toBe(128);
    });

    it('should accept custom dimension', () => {
      const provider = new LocalEmbeddingProvider(256);
      expect(provider.dimension).toBe(256);
    });

    it('should have name "local"', () => {
      const provider = new LocalEmbeddingProvider();
      expect(provider.name).toBe('local');
    });
  });

  describe('embed', () => {
    it('should return vector of correct dimension', async () => {
      const provider = new LocalEmbeddingProvider(64);
      const vector = await provider.embed('test text');
      expect(vector).toHaveLength(64);
    });

    it('should return vector with default dimension', async () => {
      const provider = new LocalEmbeddingProvider();
      const vector = await provider.embed('test text');
      expect(vector).toHaveLength(128);
    });

    it('should be deterministic (same input = same output)', async () => {
      const provider = new LocalEmbeddingProvider();
      const vector1 = await provider.embed('hello world');
      const vector2 = await provider.embed('hello world');
      expect(vector1).toEqual(vector2);
    });

    it('should produce different vectors for different inputs', async () => {
      const provider = new LocalEmbeddingProvider();
      const vector1 = await provider.embed('hello');
      const vector2 = await provider.embed('goodbye');
      expect(vector1).not.toEqual(vector2);
    });

    it('should normalize to unit vector (magnitude ~= 1)', async () => {
      const provider = new LocalEmbeddingProvider();
      const vector = await provider.embed('test normalization');

      const magnitude = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
      expect(magnitude).toBeCloseTo(1, 5);
    });

    it('should handle empty string', async () => {
      const provider = new LocalEmbeddingProvider();
      const vector = await provider.embed('');
      expect(vector).toHaveLength(128);
      // Empty string produces zero vector (all zeros)
      expect(vector.every(v => v === 0)).toBe(true);
    });

    it('should handle whitespace-only string', async () => {
      const provider = new LocalEmbeddingProvider();
      const vector = await provider.embed('   ');
      expect(vector).toHaveLength(128);
    });

    it('should handle special characters', async () => {
      const provider = new LocalEmbeddingProvider();
      const vector = await provider.embed('!@#$%^&*()');
      expect(vector).toHaveLength(128);
    });

    it('should handle unicode characters', async () => {
      const provider = new LocalEmbeddingProvider();
      const vector = await provider.embed('hello 世界 émoji 🎉');
      expect(vector).toHaveLength(128);
      const magnitude = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
      expect(magnitude).toBeCloseTo(1, 5);
    });

    it('should handle very long text', async () => {
      const provider = new LocalEmbeddingProvider();
      const longText = 'a'.repeat(10000);
      const vector = await provider.embed(longText);
      expect(vector).toHaveLength(128);
    });

    it('should be case insensitive', async () => {
      const provider = new LocalEmbeddingProvider();
      const vector1 = await provider.embed('Hello World');
      const vector2 = await provider.embed('hello world');
      expect(vector1).toEqual(vector2);
    });

    it('should trim whitespace', async () => {
      const provider = new LocalEmbeddingProvider();
      const vector1 = await provider.embed('  hello  ');
      const vector2 = await provider.embed('hello');
      expect(vector1).toEqual(vector2);
    });
  });

  describe('embedBatch', () => {
    it('should return correct number of vectors', async () => {
      const provider = new LocalEmbeddingProvider();
      const vectors = await provider.embedBatch(['one', 'two', 'three']);
      expect(vectors).toHaveLength(3);
    });

    it('should return vectors with correct dimension', async () => {
      const provider = new LocalEmbeddingProvider(64);
      const vectors = await provider.embedBatch(['one', 'two']);
      expect(vectors.every(v => v.length === 64)).toBe(true);
    });

    it('should return empty array for empty input', async () => {
      const provider = new LocalEmbeddingProvider();
      const vectors = await provider.embedBatch([]);
      expect(vectors).toEqual([]);
    });

    it('should produce same results as individual embed calls', async () => {
      const provider = new LocalEmbeddingProvider();
      const texts = ['hello', 'world', 'test'];

      const batchVectors = await provider.embedBatch(texts);
      const individualVectors = await Promise.all(texts.map(t => provider.embed(t)));

      expect(batchVectors).toEqual(individualVectors);
    });
  });

  describe('isAvailable', () => {
    it('should always return true', async () => {
      const provider = new LocalEmbeddingProvider();
      expect(await provider.isAvailable()).toBe(true);
    });
  });

  describe('semantic similarity behavior', () => {
    it('should produce higher similarity for similar texts', async () => {
      const provider = new LocalEmbeddingProvider();

      const text1 = 'machine learning algorithm';
      const text2 = 'machine learning model';
      const text3 = 'banana fruit yellow';

      const v1 = await provider.embed(text1);
      const v2 = await provider.embed(text2);
      const v3 = await provider.embed(text3);

      const sim12 = cosineSimilarity(v1, v2);
      const sim13 = cosineSimilarity(v1, v3);

      // Similar texts should have higher similarity
      expect(sim12).toBeGreaterThan(sim13);
    });

    it('should handle word overlap correctly', async () => {
      const provider = new LocalEmbeddingProvider();

      const v1 = await provider.embed('the quick brown fox');
      const v2 = await provider.embed('the quick brown dog');
      const v3 = await provider.embed('completely different text');

      const simWithOverlap = cosineSimilarity(v1, v2);
      const simWithoutOverlap = cosineSimilarity(v1, v3);

      expect(simWithOverlap).toBeGreaterThan(simWithoutOverlap);
    });
  });
});

describe('OpenAIEmbeddingProvider', () => {
  describe('constructor', () => {
    it('should use default model and dimension', () => {
      const provider = new OpenAIEmbeddingProvider();
      expect(provider.dimension).toBe(1536);
      expect(provider.name).toBe('openai');
    });

    it('should accept custom config', () => {
      const provider = new OpenAIEmbeddingProvider({
        model: 'text-embedding-ada-002',
        dimension: 1024,
      });
      expect(provider.dimension).toBe(1024);
    });
  });

  describe('isAvailable', () => {
    it('should return false when no API key', async () => {
      const provider = new OpenAIEmbeddingProvider({ apiKey: undefined });
      expect(await provider.isAvailable()).toBe(false);
    });

    it('should return true when API key provided', async () => {
      const provider = new OpenAIEmbeddingProvider({ apiKey: 'test-key' });
      expect(await provider.isAvailable()).toBe(true);
    });
  });

  describe('embed', () => {
    it('should throw when no API key', async () => {
      const provider = new OpenAIEmbeddingProvider({ apiKey: undefined });
      await expect(provider.embed('test')).rejects.toThrow('OpenAI API key not configured');
    });
  });
});

describe('MistralEmbeddingProvider', () => {
  describe('constructor', () => {
    it('should use default model and dimension', () => {
      const provider = new MistralEmbeddingProvider();
      expect(provider.dimension).toBe(1024);
      expect(provider.name).toBe('mistral');
    });

    it('should accept custom model', () => {
      const provider = new MistralEmbeddingProvider({
        model: 'custom-embed',
      });
      expect(provider.dimension).toBe(1024); // Dimension is fixed for mistral-embed
    });
  });

  describe('isAvailable', () => {
    it('should return false when no API key', async () => {
      const provider = new MistralEmbeddingProvider({ apiKey: undefined });
      expect(await provider.isAvailable()).toBe(false);
    });

    it('should return true when API key provided', async () => {
      const provider = new MistralEmbeddingProvider({ apiKey: 'test-key' });
      expect(await provider.isAvailable()).toBe(true);
    });
  });

  describe('embed', () => {
    it('should throw when no API key', async () => {
      const provider = new MistralEmbeddingProvider({ apiKey: undefined });
      await expect(provider.embed('test')).rejects.toThrow('Mistral API key not configured');
    });
  });

  describe('embedBatch', () => {
    it('should return empty array for empty input', async () => {
      const provider = new MistralEmbeddingProvider({ apiKey: 'test-key' });
      const result = await provider.embedBatch([]);
      expect(result).toEqual([]);
    });

    it('should throw when no API key', async () => {
      const provider = new MistralEmbeddingProvider({ apiKey: undefined });
      await expect(provider.embedBatch(['test'])).rejects.toThrow('Mistral API key not configured');
    });
  });
});

describe('cosineSimilarity', () => {
  it('should return 1 for identical vectors', () => {
    const v = [1, 2, 3];
    expect(cosineSimilarity(v, v)).toBeCloseTo(1);
  });

  it('should return 1 for parallel vectors', () => {
    const v1 = [1, 0, 0];
    const v2 = [2, 0, 0];
    expect(cosineSimilarity(v1, v2)).toBeCloseTo(1);
  });

  it('should return 0 for orthogonal vectors', () => {
    const v1 = [1, 0, 0];
    const v2 = [0, 1, 0];
    expect(cosineSimilarity(v1, v2)).toBeCloseTo(0);
  });

  it('should return -1 for opposite vectors', () => {
    const v1 = [1, 0, 0];
    const v2 = [-1, 0, 0];
    expect(cosineSimilarity(v1, v2)).toBeCloseTo(-1);
  });

  it('should throw on dimension mismatch', () => {
    const v1 = [1, 2, 3];
    const v2 = [1, 2];
    expect(() => cosineSimilarity(v1, v2)).toThrow('Vector dimension mismatch: 3 vs 2');
  });

  it('should return 0 for zero vectors', () => {
    const v1 = [0, 0, 0];
    const v2 = [1, 2, 3];
    expect(cosineSimilarity(v1, v2)).toBe(0);
  });

  it('should return 0 for both zero vectors', () => {
    const v = [0, 0, 0];
    expect(cosineSimilarity(v, v)).toBe(0);
  });

  it('should be symmetric', () => {
    const v1 = [1, 2, 3];
    const v2 = [4, 5, 6];
    expect(cosineSimilarity(v1, v2)).toBeCloseTo(cosineSimilarity(v2, v1));
  });

  it('should handle negative components', () => {
    const v1 = [-1, 2, -3];
    const v2 = [1, -2, 3];
    expect(cosineSimilarity(v1, v2)).toBeCloseTo(-1);
  });

  it('should produce values in [-1, 1] range', () => {
    const vectors = [
      [1, 2, 3],
      [-1, 0, 1],
      [0.5, -0.5, 0],
      [100, 200, 300],
    ];

    for (const v1 of vectors) {
      for (const v2 of vectors) {
        const sim = cosineSimilarity(v1, v2);
        expect(sim).toBeGreaterThanOrEqual(-1);
        expect(sim).toBeLessThanOrEqual(1);
      }
    }
  });

  it('should handle very small values', () => {
    const v1 = [1e-10, 1e-10, 1e-10];
    const v2 = [1e-10, 1e-10, 1e-10];
    expect(cosineSimilarity(v1, v2)).toBeCloseTo(1);
  });

  it('should handle very large values', () => {
    const v1 = [1e10, 1e10, 1e10];
    const v2 = [1e10, 1e10, 1e10];
    expect(cosineSimilarity(v1, v2)).toBeCloseTo(1);
  });

  it('should calculate correct value for known angle', () => {
    // 45 degree angle: cos(45°) ≈ 0.707
    const v1 = [1, 0];
    const v2 = [1, 1];
    const expected = 1 / Math.sqrt(2); // cos(45°)
    expect(cosineSimilarity(v1, v2)).toBeCloseTo(expected, 5);
  });

  it('should handle single dimension', () => {
    expect(cosineSimilarity([5], [3])).toBeCloseTo(1);
    expect(cosineSimilarity([5], [-3])).toBeCloseTo(-1);
  });

  it('should handle high dimensions', () => {
    const dim = 1536;
    const v1 = Array.from({ length: dim }, (_, i) => Math.sin(i));
    const v2 = Array.from({ length: dim }, (_, i) => Math.sin(i));
    expect(cosineSimilarity(v1, v2)).toBeCloseTo(1);
  });
});

describe('createEmbeddingProvider', () => {
  it('should create LocalEmbeddingProvider by default', () => {
    const provider = createEmbeddingProvider();
    expect(provider.name).toBe('local');
    expect(provider.dimension).toBe(128);
  });

  it('should create LocalEmbeddingProvider for local config', () => {
    const provider = createEmbeddingProvider({ provider: 'local', dimension: 64 });
    expect(provider.name).toBe('local');
    expect(provider.dimension).toBe(64);
  });

  it('should create OpenAIEmbeddingProvider for openai config', () => {
    const provider = createEmbeddingProvider({ provider: 'openai', apiKey: 'test' });
    expect(provider.name).toBe('openai');
  });

  it('should create MistralEmbeddingProvider for mistral config', () => {
    const provider = createEmbeddingProvider({ provider: 'mistral', apiKey: 'test' });
    expect(provider.name).toBe('mistral');
    expect(provider.dimension).toBe(1024);
  });

  it('should fallback to local for unknown provider', () => {
    const provider = createEmbeddingProvider({ provider: 'unknown' as 'local' });
    expect(provider.name).toBe('local');
  });
});
