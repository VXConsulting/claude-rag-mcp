/**
 * Retrieval Service - Dev Infrastructure
 *
 * Queries the context store and formats results for prompt injection.
 * Handles similarity search, recency weighting, and prompt formatting.
 */

import type {
  ContextQuery,
  RetrievedContext,
  RetrievalConfig,
  ContextEntryType,
} from './types.js';
import type { IContextStore } from './context-store.js';
import type { IEmbeddingProvider } from './embedding-provider.js';

/**
 * Default retrieval configuration
 */
const DEFAULT_RETRIEVAL_CONFIG: RetrievalConfig = {
  topK: 8,
  similarityThreshold: 0.7,
  recencyWeight: 0.2,
};

/**
 * Type boost factors for different entry types
 * Higher values increase the relevance score for that type
 */
const TYPE_BOOST: Record<ContextEntryType, number> = {
  architecture: 1.2,  // Architectural decisions are highly valuable
  pattern: 1.1,       // Patterns are generally useful
  style: 1.0,         // Style is context-dependent
  lesson: 1.15,       // Lessons learned are important
  'anti-pattern': 1.25, // Anti-patterns are crucial to avoid mistakes
};

/**
 * Maximum age (in days) for full recency score
 */
const RECENCY_FULL_SCORE_DAYS = 7;

/**
 * Age (in days) at which recency score reaches zero
 */
const RECENCY_ZERO_SCORE_DAYS = 90;

export interface RetrievalServiceOptions {
  store: IContextStore;
  embeddingProvider: IEmbeddingProvider;
  config?: Partial<RetrievalConfig>;
}

/**
 * RetrievalService handles querying and scoring context entries
 */
export class RetrievalService {
  private store: IContextStore;
  private embeddingProvider: IEmbeddingProvider;
  private config: RetrievalConfig;

  constructor(options: RetrievalServiceOptions) {
    this.store = options.store;
    this.embeddingProvider = options.embeddingProvider;
    this.config = {
      ...DEFAULT_RETRIEVAL_CONFIG,
      ...options.config,
    };
  }

  /**
   * Retrieve relevant context entries for a query
   */
  async retrieve(query: ContextQuery): Promise<RetrievedContext[]> {
    const topK = query.topK ?? this.config.topK;
    const similarityThreshold = query.similarityThreshold ?? this.config.similarityThreshold;

    // Generate embedding for the query
    const queryEmbedding = await this.embeddingProvider.embed(query.intent);

    // Query the store
    const storeResults = await this.store.query({
      embedding: queryEmbedding,
      types: query.types,
      limit: topK * 2, // Fetch more to account for filtering
      minSimilarity: similarityThreshold * 0.5, // Lower threshold, we'll filter after scoring
    });

    // Score and filter results
    const now = new Date();
    const scored: RetrievedContext[] = [];

    for (const result of storeResults) {
      const similarity = result.similarity ?? 0;
      const recency = this.calculateRecencyScore(result.entry.createdAt, now);
      const typeBoost = TYPE_BOOST[result.entry.type];

      // Combine scores with weights
      const baseScore = similarity * (1 - this.config.recencyWeight) +
                       recency * this.config.recencyWeight;
      const finalScore = baseScore * typeBoost;

      // Apply similarity threshold after combining
      if (similarity >= similarityThreshold) {
        scored.push({
          entry: result.entry,
          score: finalScore,
          scoreBreakdown: {
            similarity,
            recency,
            typeBoost,
          },
        });

        // Update last accessed timestamp
        await this.store.touch(result.entry.id);
      }
    }

    // Sort by final score (descending) and take topK
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }

  /**
   * Format retrieved entries for injection into an agent prompt
   */
  formatForPrompt(entries: RetrievedContext[]): string {
    if (entries.length === 0) {
      return '';
    }

    const lines: string[] = [
      '# Relevant Project Context',
      '',
      'The following knowledge from previous tasks may be relevant:',
      '',
    ];

    // Group by type for better readability
    const grouped = this.groupByType(entries);

    for (const [type, typeEntries] of Object.entries(grouped)) {
      if (typeEntries.length === 0) continue;

      lines.push(`## ${this.formatTypeName(type as ContextEntryType)}`);
      lines.push('');

      for (const { entry, score } of typeEntries) {
        // Format the entry
        lines.push(`### ${this.extractTitle(entry.content)} (relevance: ${(score * 100).toFixed(0)}%)`);
        lines.push('');
        lines.push(this.truncateContent(entry.content, 500));
        lines.push('');

        // Add source info if available
        if (entry.source.phase) {
          lines.push(`*Source: ${entry.source.phase} phase*`);
          lines.push('');
        }
      }
    }

    return lines.join('\n');
  }

  /**
   * Calculate recency score (0-1) based on entry age
   */
  private calculateRecencyScore(createdAt: Date, now: Date): number {
    const ageMs = now.getTime() - createdAt.getTime();
    const ageDays = ageMs / (1000 * 60 * 60 * 24);

    if (ageDays <= RECENCY_FULL_SCORE_DAYS) {
      return 1.0;
    }

    if (ageDays >= RECENCY_ZERO_SCORE_DAYS) {
      return 0.0;
    }

    // Linear decay between full score and zero score days
    const range = RECENCY_ZERO_SCORE_DAYS - RECENCY_FULL_SCORE_DAYS;
    const adjustedAge = ageDays - RECENCY_FULL_SCORE_DAYS;
    return 1.0 - (adjustedAge / range);
  }

  /**
   * Group entries by type
   */
  private groupByType(entries: RetrievedContext[]): Record<string, RetrievedContext[]> {
    const grouped: Record<string, RetrievedContext[]> = {
      architecture: [],
      pattern: [],
      style: [],
      lesson: [],
      'anti-pattern': [],
    };

    for (const entry of entries) {
      const type = entry.entry.type;
      if (grouped[type]) {
        grouped[type].push(entry);
      }
    }

    return grouped;
  }

  /**
   * Format entry type name for display
   */
  private formatTypeName(type: ContextEntryType): string {
    const names: Record<ContextEntryType, string> = {
      architecture: 'Architectural Decisions',
      pattern: 'Code Patterns',
      style: 'Style Guidelines',
      lesson: 'Lessons Learned',
      'anti-pattern': 'Anti-Patterns to Avoid',
    };
    return names[type] ?? type;
  }

  /**
   * Extract a title from content (first line or truncated)
   */
  private extractTitle(content: string): string {
    const firstLine = content.split('\n')[0].trim();

    // Remove markdown headers
    const withoutHeaders = firstLine.replace(/^#+\s*/, '');

    // Truncate if too long
    if (withoutHeaders.length > 60) {
      return withoutHeaders.slice(0, 57) + '...';
    }

    return withoutHeaders || 'Untitled';
  }

  /**
   * Truncate content to a maximum length
   */
  private truncateContent(content: string, maxLength: number): string {
    if (content.length <= maxLength) {
      return content;
    }

    // Try to break at a word boundary
    const truncated = content.slice(0, maxLength);
    const lastSpace = truncated.lastIndexOf(' ');

    if (lastSpace > maxLength * 0.8) {
      return truncated.slice(0, lastSpace) + '...';
    }

    return truncated + '...';
  }
}
