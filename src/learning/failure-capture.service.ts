/**
 * Failure Capture Service - Dev Infrastructure
 *
 * Captures failures for later analysis.
 * Simplified in v2.0.0: generic failure capture without orchestrator dependency.
 */

import type { IFailureDB } from './failure-db.js';
import type { FailureCase, FailureType, FailureResolution } from './types.js';
import { createFailureCase } from './types.js';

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
export class FailureCaptureService {
  private db: IFailureDB;

  constructor(db: IFailureDB) {
    this.db = db;
  }

  /**
   * Capture a failure for later analysis
   *
   * @returns The failure ID if captured successfully, null otherwise
   */
  async captureFailure(input: FailureCaptureInput): Promise<string | null> {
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
    } catch (err) {
      // Graceful degradation - log but don't throw
      console.error('[FailureCaptureService] Failed to capture failure:', err);
      return null;
    }
  }

  /**
   * Record the resolution of a previously captured failure
   */
  async recordResolution(
    failureId: string,
    success: boolean,
    changes?: string,
  ): Promise<void> {
    try {
      const failure = await this.db.getFailure(failureId);
      if (!failure) {
        console.warn(`[FailureCaptureService] Failure not found: ${failureId}`);
        return;
      }

      const resolution: FailureResolution = {
        attempt: (failure.resolution?.attempt ?? 0) + 1,
        success,
        changes,
      };

      await this.db.updateFailure(failureId, { resolution });
    } catch (err) {
      // Graceful degradation
      console.error('[FailureCaptureService] Failed to record resolution:', err);
    }
  }

  /**
   * Get the database instance
   */
  getDB(): IFailureDB {
    return this.db;
  }
}

/** Singleton instance */
let captureServiceInstance: FailureCaptureService | null = null;

/**
 * Get the singleton failure capture service
 */
export function getFailureCaptureService(): FailureCaptureService | null {
  return captureServiceInstance;
}

/**
 * Set the singleton failure capture service
 */
export function setFailureCaptureService(service: FailureCaptureService | null): void {
  captureServiceInstance = service;
}
