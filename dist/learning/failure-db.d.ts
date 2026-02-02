/**
 * Failure Database - Dev Infrastructure
 *
 * Persistence layer for failure cases and root cause analyses.
 * Supports both SQLite (production) and Memory (testing) implementations.
 */
import type { FailureCase, RootCauseAnalysis, FailureDBConfig } from './types.js';
/**
 * Interface for failure database operations
 */
export interface IFailureDB {
    /** Initialize the database (create tables if needed) */
    initialize(): Promise<void>;
    /** Close the database connection */
    close(): Promise<void>;
    /** Insert a new failure case */
    insertFailure(failure: FailureCase): Promise<void>;
    /** Get a failure case by ID */
    getFailure(id: string): Promise<FailureCase | null>;
    /** Update a failure case */
    updateFailure(id: string, updates: Partial<FailureCase>): Promise<void>;
    /** Get unanalyzed failures (for batch processing) */
    getUnanalyzedFailures(limit: number): Promise<FailureCase[]>;
    /** Get failures by task ID */
    getFailuresByTaskId(taskId: string): Promise<FailureCase[]>;
    /** Get failures by type */
    getFailuresByType(type: string): Promise<FailureCase[]>;
    /** Delete failures older than specified days */
    pruneOldFailures(retentionDays: number): Promise<number>;
    /** Get total failure count */
    getFailureCount(): Promise<number>;
    /** Insert a new analysis */
    insertAnalysis(analysis: RootCauseAnalysis): Promise<void>;
    /** Get an analysis by ID */
    getAnalysis(id: string): Promise<RootCauseAnalysis | null>;
    /** Get analysis by failure case ID */
    getAnalysisByFailureId(failureCaseId: string): Promise<RootCauseAnalysis | null>;
    /** Update an analysis */
    updateAnalysis(id: string, updates: Partial<RootCauseAnalysis>): Promise<void>;
    /** Get high-confidence analyses that haven't been ingested */
    getUningestedAnalyses(minConfidence: number): Promise<RootCauseAnalysis[]>;
}
/**
 * In-memory implementation for testing
 */
export declare class MemoryFailureDB implements IFailureDB {
    private failures;
    private analyses;
    initialize(): Promise<void>;
    close(): Promise<void>;
    insertFailure(failure: FailureCase): Promise<void>;
    getFailure(id: string): Promise<FailureCase | null>;
    updateFailure(id: string, updates: Partial<FailureCase>): Promise<void>;
    getUnanalyzedFailures(limit: number): Promise<FailureCase[]>;
    getFailuresByTaskId(taskId: string): Promise<FailureCase[]>;
    getFailuresByType(type: string): Promise<FailureCase[]>;
    pruneOldFailures(retentionDays: number): Promise<number>;
    getFailureCount(): Promise<number>;
    insertAnalysis(analysis: RootCauseAnalysis): Promise<void>;
    getAnalysis(id: string): Promise<RootCauseAnalysis | null>;
    getAnalysisByFailureId(failureCaseId: string): Promise<RootCauseAnalysis | null>;
    updateAnalysis(id: string, updates: Partial<RootCauseAnalysis>): Promise<void>;
    getUningestedAnalyses(minConfidence: number): Promise<RootCauseAnalysis[]>;
}
/**
 * SQLite implementation for production use
 */
export declare class SQLiteFailureDB implements IFailureDB {
    private db;
    private config;
    constructor(config?: Partial<FailureDBConfig>);
    initialize(): Promise<void>;
    close(): Promise<void>;
    private ensureDB;
    insertFailure(failure: FailureCase): Promise<void>;
    getFailure(id: string): Promise<FailureCase | null>;
    updateFailure(id: string, updates: Partial<FailureCase>): Promise<void>;
    getUnanalyzedFailures(limit: number): Promise<FailureCase[]>;
    getFailuresByTaskId(taskId: string): Promise<FailureCase[]>;
    getFailuresByType(type: string): Promise<FailureCase[]>;
    pruneOldFailures(retentionDays: number): Promise<number>;
    getFailureCount(): Promise<number>;
    insertAnalysis(analysis: RootCauseAnalysis): Promise<void>;
    getAnalysis(id: string): Promise<RootCauseAnalysis | null>;
    getAnalysisByFailureId(failureCaseId: string): Promise<RootCauseAnalysis | null>;
    updateAnalysis(id: string, updates: Partial<RootCauseAnalysis>): Promise<void>;
    getUningestedAnalyses(minConfidence: number): Promise<RootCauseAnalysis[]>;
    private rowToFailure;
    private rowToAnalysis;
}
/**
 * Factory function to create the appropriate database implementation
 */
export declare function createFailureDB(config?: Partial<FailureDBConfig>): IFailureDB;
//# sourceMappingURL=failure-db.d.ts.map