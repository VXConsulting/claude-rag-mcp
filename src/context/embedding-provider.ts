/**
 * Embedding Provider - Dev Infrastructure
 *
 * Generates vector embeddings for semantic search.
 * Supports local (hash-based) and OpenAI providers.
 */

import type { EmbeddingConfig } from './types.js';

/**
 * Interface for embedding providers
 */
export interface IEmbeddingProvider {
  /** Provider name for identification */
  readonly name: string;

  /** Embedding dimension */
  readonly dimension: number;

  /**
   * Generate an embedding for a single text
   */
  embed(text: string): Promise<number[]>;

  /**
   * Generate embeddings for multiple texts (batch)
   */
  embedBatch(texts: string[]): Promise<number[][]>;

  /**
   * Check if the provider is available/configured
   */
  isAvailable(): Promise<boolean>;
}

/**
 * Local embedding provider using hash-based vectors.
 * Fast and deterministic, suitable for testing and basic similarity.
 * NOT suitable for production semantic search.
 */
export class LocalEmbeddingProvider implements IEmbeddingProvider {
  readonly name = 'local';
  readonly dimension: number;

  constructor(dimension = 128) {
    this.dimension = dimension;
  }

  async embed(text: string): Promise<number[]> {
    return this.hashToVector(text);
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    return texts.map(text => this.hashToVector(text));
  }

  async isAvailable(): Promise<boolean> {
    return true;
  }

  /**
   * Convert text to a deterministic vector using hashing.
   * Uses character n-grams for basic semantic similarity.
   */
  private hashToVector(text: string): number[] {
    const vector = new Array(this.dimension).fill(0);
    const normalized = text.toLowerCase().trim();

    // Generate n-grams (2-4 characters) for better semantic capture
    const ngrams: string[] = [];
    for (let n = 2; n <= 4; n++) {
      for (let i = 0; i <= normalized.length - n; i++) {
        ngrams.push(normalized.slice(i, i + n));
      }
    }

    // Also include whole words
    const words = normalized.split(/\s+/).filter(w => w.length > 0);
    ngrams.push(...words);

    // Hash each n-gram to a position and accumulate
    for (const ngram of ngrams) {
      const hash = this.simpleHash(ngram);
      const position = Math.abs(hash) % this.dimension;
      const value = ((hash >> 16) & 0xffff) / 0xffff; // 0-1
      vector[position] += value - 0.5; // Center around 0
    }

    // Normalize to unit vector
    const magnitude = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
    if (magnitude > 0) {
      for (let i = 0; i < vector.length; i++) {
        vector[i] /= magnitude;
      }
    }

    return vector;
  }

  /**
   * Simple string hash function (djb2 variant)
   */
  private simpleHash(str: string): number {
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) + hash) ^ str.charCodeAt(i);
    }
    return hash;
  }
}

/**
 * OpenAI embedding provider for production semantic search.
 * Requires OPENAI_API_KEY environment variable or config.
 */
export class OpenAIEmbeddingProvider implements IEmbeddingProvider {
  readonly name = 'openai';
  readonly dimension: number;

  private readonly model: string;
  private readonly apiKey: string | undefined;

  constructor(config?: Partial<EmbeddingConfig>) {
    this.model = config?.model ?? 'text-embedding-3-small';
    this.dimension = config?.dimension ?? 1536;
    this.apiKey = config?.apiKey ?? process.env.OPENAI_API_KEY;
  }

  async embed(text: string): Promise<number[]> {
    const embeddings = await this.embedBatch([text]);
    return embeddings[0];
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    if (!this.apiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        input: texts,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenAI API error: ${response.status} - ${error}`);
    }

    const data = (await response.json()) as {
      data: Array<{ embedding: number[]; index: number }>;
    };

    // Sort by index to maintain order
    const sorted = data.data.sort((a, b) => a.index - b.index);
    return sorted.map(item => item.embedding);
  }

  async isAvailable(): Promise<boolean> {
    return !!this.apiKey;
  }
}

/**
 * Mistral embedding provider for production semantic search.
 * Uses the mistral-embed model (1024 dimensions).
 * Requires MISTRAL_API_KEY environment variable or config.
 */
export class MistralEmbeddingProvider implements IEmbeddingProvider {
  readonly name = 'mistral';
  readonly dimension = 1024; // mistral-embed always returns 1024 dimensions

  private readonly model: string;
  private readonly apiKey: string | undefined;

  constructor(config?: Partial<EmbeddingConfig>) {
    this.model = config?.model ?? 'mistral-embed';
    // Allow explicit undefined in config to override env var (useful for testing)
    this.apiKey = config && 'apiKey' in config
      ? config.apiKey
      : process.env.MISTRAL_API_KEY;
  }

  async embed(text: string): Promise<number[]> {
    const embeddings = await this.embedBatch([text]);
    return embeddings[0];
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    if (!this.apiKey) {
      throw new Error('Mistral API key not configured');
    }

    if (texts.length === 0) {
      return [];
    }

    const response = await fetch('https://api.mistral.ai/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        input: texts,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Mistral API error: ${response.status} - ${error}`);
    }

    const data = (await response.json()) as {
      data: Array<{ embedding: number[]; index: number }>;
    };

    // Sort by index to maintain order
    const sorted = data.data.sort((a, b) => a.index - b.index);
    return sorted.map(item => item.embedding);
  }

  async isAvailable(): Promise<boolean> {
    return !!this.apiKey;
  }
}

/**
 * Factory function to create an embedding provider based on config
 */
export function createEmbeddingProvider(config?: EmbeddingConfig): IEmbeddingProvider {
  if (!config || config.provider === 'local') {
    return new LocalEmbeddingProvider(config?.dimension ?? 128);
  }

  if (config.provider === 'openai') {
    return new OpenAIEmbeddingProvider(config);
  }

  if (config.provider === 'mistral') {
    return new MistralEmbeddingProvider(config);
  }

  // Fallback to local
  return new LocalEmbeddingProvider();
}

/**
 * Compute cosine similarity between two vectors
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error(`Vector dimension mismatch: ${a.length} vs ${b.length}`);
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  if (denominator === 0) {
    return 0;
  }

  return dotProduct / denominator;
}
