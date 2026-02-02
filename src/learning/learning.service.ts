/**
 * Learning Service - Dev Infrastructure
 *
 * Singleton facade for the learning module.
 * Simplified: captures failures without automatic RCI analysis.
 */

import type { IFailureDB } from './failure-db.js';
import { createFailureDB } from './failure-db.js';
import { FailureCaptureService, setFailureCaptureService } from './failure-capture.service.js';
import type { LearningConfig } from './types.js';
import { DEFAULT_LEARNING_CONFIG } from './types.js';

/**
 * Initialization state for the learning service
 */
type InitState = 'pending' | 'ready' | 'failed' | 'disabled';

/**
 * Facade for the learning module
 */
export class LearningService {
  private config: LearningConfig;
  private db: IFailureDB | null = null;
  private captureService: FailureCaptureService | null = null;
  private initState: InitState = 'pending';
  private initError: Error | null = null;

  constructor(config?: Partial<LearningConfig>) {
    this.config = {
      ...DEFAULT_LEARNING_CONFIG,
      ...config,
      failureDB: {
        ...DEFAULT_LEARNING_CONFIG.failureDB,
        ...config?.failureDB,
      },
      processor: {
        ...DEFAULT_LEARNING_CONFIG.processor,
        ...config?.processor,
      },
    };
  }

  /**
   * Initialize the learning service
   */
  async initialize(): Promise<void> {
    if (this.initState !== 'pending') {
      return;
    }

    if (!this.config.enabled) {
      this.initState = 'disabled';
      return;
    }

    try {
      // Create and initialize database
      this.db = createFailureDB(this.config.failureDB);
      await this.db.initialize();

      // Create capture service
      this.captureService = new FailureCaptureService(this.db);
      setFailureCaptureService(this.captureService);

      this.initState = 'ready';
    } catch (err) {
      console.error('[LearningService] Initialization failed:', err);
      this.initError = err instanceof Error ? err : new Error(String(err));
      this.initState = 'failed';
      // Graceful degradation - don't throw
    }
  }

  /**
   * Check if the learning service is enabled and ready
   */
  isEnabled(): boolean {
    return this.config.enabled && this.initState === 'ready';
  }

  /**
   * Check if the service is initialized (ready or disabled)
   */
  isInitialized(): boolean {
    return this.initState === 'ready' || this.initState === 'disabled';
  }

  /**
   * Check if initialization failed
   */
  hasFailed(): boolean {
    return this.initState === 'failed';
  }

  /**
   * Get initialization error if any
   */
  getInitError(): Error | null {
    return this.initError;
  }

  /**
   * Get the initialization state
   */
  getInitState(): InitState {
    return this.initState;
  }

  /**
   * Get the failure database
   */
  getDB(): IFailureDB | null {
    return this.db;
  }

  /**
   * Get the failure capture service
   */
  getCaptureService(): FailureCaptureService | null {
    return this.captureService;
  }

  /**
   * Get current configuration
   */
  getConfig(): LearningConfig {
    return { ...this.config };
  }

  /**
   * Get statistics about stored failures
   */
  async getStats(): Promise<{
    failureCount: number;
    unanalyzedCount: number;
  }> {
    if (!this.db || !this.isEnabled()) {
      return {
        failureCount: 0,
        unanalyzedCount: 0,
      };
    }

    try {
      const failureCount = await this.db.getFailureCount();
      const unanalyzedFailures = await this.db.getUnanalyzedFailures(10000);

      return {
        failureCount,
        unanalyzedCount: unanalyzedFailures.length,
      };
    } catch {
      return {
        failureCount: 0,
        unanalyzedCount: 0,
      };
    }
  }

  /**
   * Prune old failures based on retention policy
   */
  async prune(): Promise<number> {
    if (!this.db || !this.isEnabled()) {
      return 0;
    }

    try {
      return await this.db.pruneOldFailures(
        this.config.failureDB.retentionDays ?? DEFAULT_LEARNING_CONFIG.failureDB.retentionDays!,
      );
    } catch {
      return 0;
    }
  }

  /**
   * Shutdown the learning service
   */
  async shutdown(): Promise<void> {
    if (this.db) {
      await this.db.close();
    }

    setFailureCaptureService(null);

    this.db = null;
    this.captureService = null;
    this.initState = 'pending';
    this.initError = null;
  }
}

/** Singleton instance */
let learningServiceInstance: LearningService | null = null;

/**
 * Get the singleton learning service
 *
 * @param config Configuration (only used on first call)
 */
export function getLearningService(config?: Partial<LearningConfig>): LearningService {
  if (!learningServiceInstance) {
    learningServiceInstance = new LearningService(config);
  }
  return learningServiceInstance;
}

/**
 * Reset the singleton (for testing)
 */
export function resetLearningService(): void {
  if (learningServiceInstance) {
    void learningServiceInstance.shutdown();
  }
  learningServiceInstance = null;
}
