/**
 * Failure Capture Service - Dev Infrastructure
 *
 * Captures failures for later analysis.
 * Simplified in v2.0.0: generic failure capture without orchestrator dependency.
 */
import { createFailureCase } from './types.js';
/**
 * Service for capturing failures
 */
export class FailureCaptureService {
    db;
    constructor(db) {
        this.db = db;
    }
    /**
     * Capture a failure for later analysis
     *
     * @returns The failure ID if captured successfully, null otherwise
     */
    async captureFailure(input) {
        try {
            const failure = createFailureCase({
                taskId: input.taskId,
                taskIntent: input.taskIntent,
                phase: input.phase,
                failureType: input.failureType,
                failingAgent: input.failingAgent,
                error: input.error,
                context: {
                    previousOutputs: input.context?.previousOutputs ?? {},
                    agentFeedback: input.context?.agentFeedback,
                    files: input.context?.files,
                },
                codeSnapshot: input.codeSnapshot,
            });
            await this.db.insertFailure(failure);
            return failure.id;
        }
        catch (err) {
            // Graceful degradation - log but don't throw
            console.error('[FailureCaptureService] Failed to capture failure:', err);
            return null;
        }
    }
    /**
     * Record the resolution of a previously captured failure
     */
    async recordResolution(failureId, success, changes) {
        try {
            const failure = await this.db.getFailure(failureId);
            if (!failure) {
                console.warn(`[FailureCaptureService] Failure not found: ${failureId}`);
                return;
            }
            const resolution = {
                attempt: (failure.resolution?.attempt ?? 0) + 1,
                success,
                changes,
            };
            await this.db.updateFailure(failureId, { resolution });
        }
        catch (err) {
            // Graceful degradation
            console.error('[FailureCaptureService] Failed to record resolution:', err);
        }
    }
    /**
     * Get the database instance
     */
    getDB() {
        return this.db;
    }
}
/** Singleton instance */
let captureServiceInstance = null;
/**
 * Get the singleton failure capture service
 */
export function getFailureCaptureService() {
    return captureServiceInstance;
}
/**
 * Set the singleton failure capture service
 */
export function setFailureCaptureService(service) {
    captureServiceInstance = service;
}
//# sourceMappingURL=failure-capture.service.js.map