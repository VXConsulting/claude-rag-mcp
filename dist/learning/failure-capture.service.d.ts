/**
 * Failure Capture Service - Dev Infrastructure
 *
 * Captures failures for later analysis.
 * Simplified in v2.0.0: generic failure capture without orchestrator dependency.
 */
import type { IFailureDB } from './failure-db.js';
import type { FailureType } from './types.js';
/**
 * Input for capturing a failure
 */
export interface FailureCaptureInput {
    taskId: string;
    taskIntent: string;
    phase: string;
    failureType: FailureType;
    failingAgent: string;
    error: {
        message: string;
        stack?: string;
        code?: string;
    };
    context?: {
        previousOutputs?: Record<string, string>;
        agentFeedback?: string;
        files?: string[];
    };
    codeSnapshot?: string;
}
/**
 * Service for capturing failures
 */
export declare class FailureCaptureService {
    private db;
    constructor(db: IFailureDB);
    /**
     * Capture a failure for later analysis
     *
     * @returns The failure ID if captured successfully, null otherwise
     */
    captureFailure(input: FailureCaptureInput): Promise<string | null>;
    /**
     * Record the resolution of a previously captured failure
     */
    recordResolution(failureId: string, success: boolean, changes?: string): Promise<void>;
    /**
     * Get the database instance
     */
    getDB(): IFailureDB;
}
/**
 * Get the singleton failure capture service
 */
export declare function getFailureCaptureService(): FailureCaptureService | null;
/**
 * Set the singleton failure capture service
 */
export declare function setFailureCaptureService(service: FailureCaptureService | null): void;
//# sourceMappingURL=failure-capture.service.d.ts.map