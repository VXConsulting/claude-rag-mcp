/**
 * Learning Service - Dev Infrastructure
 *
 * Singleton facade for the learning module.
 * Simplified: captures failures without automatic RCI analysis.
 */
import type { IFailureDB } from './failure-db.js';
import { FailureCaptureService } from './failure-capture.service.js';
import type { LearningConfig } from './types.js';
/**
 * Initialization state for the learning service
 */
type InitState = 'pending' | 'ready' | 'failed' | 'disabled';
/**
 * Facade for the learning module
 */
export declare class LearningService {
    private config;
    private db;
    private captureService;
    private initState;
    private initError;
    constructor(config?: Partial<LearningConfig>);
    /**
     * Initialize the learning service
     */
    initialize(): Promise<void>;
    /**
     * Check if the learning service is enabled and ready
     */
    isEnabled(): boolean;
    /**
     * Check if the service is initialized (ready or disabled)
     */
    isInitialized(): boolean;
    /**
     * Check if initialization failed
     */
    hasFailed(): boolean;
    /**
     * Get initialization error if any
     */
    getInitError(): Error | null;
    /**
     * Get the initialization state
     */
    getInitState(): InitState;
    /**
     * Get the failure database
     */
    getDB(): IFailureDB | null;
    /**
     * Get the failure capture service
     */
    getCaptureService(): FailureCaptureService | null;
    /**
     * Get current configuration
     */
    getConfig(): LearningConfig;
    /**
     * Get statistics about stored failures
     */
    getStats(): Promise<{
        failureCount: number;
        unanalyzedCount: number;
    }>;
    /**
     * Prune old failures based on retention policy
     */
    prune(): Promise<number>;
    /**
     * Shutdown the learning service
     */
    shutdown(): Promise<void>;
}
/**
 * Get the singleton learning service
 *
 * @param config Configuration (only used on first call)
 */
export declare function getLearningService(config?: Partial<LearningConfig>): LearningService;
/**
 * Reset the singleton (for testing)
 */
export declare function resetLearningService(): void;
export {};
//# sourceMappingURL=learning.service.d.ts.map