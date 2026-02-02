/**
 * Failure Database - Dev Infrastructure
 *
 * Persistence layer for failure cases and root cause analyses.
 * Supports both SQLite (production) and Memory (testing) implementations.
 */
import { DEFAULT_LEARNING_CONFIG } from './types.js';
/**
 * In-memory implementation for testing
 */
export class MemoryFailureDB {
    failures = new Map();
    analyses = new Map();
    async initialize() {
        // No-op for memory implementation
    }
    async close() {
        this.failures.clear();
        this.analyses.clear();
    }
    async insertFailure(failure) {
        this.failures.set(failure.id, { ...failure });
    }
    async getFailure(id) {
        const failure = this.failures.get(id);
        return failure ? { ...failure } : null;
    }
    async updateFailure(id, updates) {
        const existing = this.failures.get(id);
        if (existing) {
            this.failures.set(id, { ...existing, ...updates });
        }
    }
    async getUnanalyzedFailures(limit) {
        const unanalyzed = Array.from(this.failures.values())
            .filter(f => !f.analyzed)
            .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
            .slice(0, limit);
        return unanalyzed.map(f => ({ ...f }));
    }
    async getFailuresByTaskId(taskId) {
        return Array.from(this.failures.values())
            .filter(f => f.taskId === taskId)
            .map(f => ({ ...f }));
    }
    async getFailuresByType(type) {
        return Array.from(this.failures.values())
            .filter(f => f.failureType === type)
            .map(f => ({ ...f }));
    }
    async pruneOldFailures(retentionDays) {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - retentionDays);
        let pruned = 0;
        for (const [id, failure] of this.failures.entries()) {
            if (failure.timestamp < cutoff) {
                // Also remove associated analysis
                if (failure.analysisId) {
                    this.analyses.delete(failure.analysisId);
                }
                this.failures.delete(id);
                pruned++;
            }
        }
        return pruned;
    }
    async getFailureCount() {
        return this.failures.size;
    }
    async insertAnalysis(analysis) {
        this.analyses.set(analysis.id, { ...analysis });
    }
    async getAnalysis(id) {
        const analysis = this.analyses.get(id);
        return analysis ? { ...analysis } : null;
    }
    async getAnalysisByFailureId(failureCaseId) {
        const analysis = Array.from(this.analyses.values())
            .find(a => a.failureCaseId === failureCaseId);
        return analysis ? { ...analysis } : null;
    }
    async updateAnalysis(id, updates) {
        const existing = this.analyses.get(id);
        if (existing) {
            this.analyses.set(id, { ...existing, ...updates });
        }
    }
    async getUningestedAnalyses(minConfidence) {
        return Array.from(this.analyses.values())
            .filter(a => !a.ingested && a.confidence >= minConfidence)
            .map(a => ({ ...a }));
    }
}
/**
 * SQLite implementation for production use
 */
export class SQLiteFailureDB {
    db = null;
    config;
    constructor(config) {
        this.config = {
            ...DEFAULT_LEARNING_CONFIG.failureDB,
            ...config,
        };
    }
    async initialize() {
        // Dynamic import to avoid requiring better-sqlite3 when not used
        const Database = (await import('better-sqlite3')).default;
        // Ensure directory exists
        const path = await import('node:path');
        const fs = await import('node:fs');
        const dir = path.dirname(this.config.dbPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        this.db = new Database(this.config.dbPath);
        // Enable foreign keys
        this.db.pragma('foreign_keys = ON');
        // Create tables
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS failures (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        task_id TEXT NOT NULL,
        task_intent TEXT NOT NULL,
        phase TEXT NOT NULL,
        failure_type TEXT NOT NULL,
        failing_agent TEXT NOT NULL,
        error_json TEXT NOT NULL,
        context_json TEXT NOT NULL,
        code_snapshot TEXT,
        resolution_json TEXT,
        analyzed INTEGER DEFAULT 0,
        analysis_id TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_failures_analyzed ON failures(analyzed);
      CREATE INDEX IF NOT EXISTS idx_failures_type ON failures(failure_type);
      CREATE INDEX IF NOT EXISTS idx_failures_timestamp ON failures(timestamp);
      CREATE INDEX IF NOT EXISTS idx_failures_task_id ON failures(task_id);

      CREATE TABLE IF NOT EXISTS analyses (
        id TEXT PRIMARY KEY,
        failure_case_id TEXT NOT NULL,
        analyzed_at TEXT NOT NULL,
        root_causes_json TEXT NOT NULL,
        lesson TEXT NOT NULL,
        preventative_measure TEXT NOT NULL,
        related_cases_json TEXT NOT NULL,
        confidence REAL NOT NULL,
        ingested INTEGER DEFAULT 0,
        context_entry_ids_json TEXT,
        FOREIGN KEY (failure_case_id) REFERENCES failures(id)
      );

      CREATE INDEX IF NOT EXISTS idx_analyses_confidence ON analyses(confidence);
      CREATE INDEX IF NOT EXISTS idx_analyses_ingested ON analyses(ingested);
    `);
    }
    async close() {
        if (this.db) {
            this.db.close();
            this.db = null;
        }
    }
    ensureDB() {
        if (!this.db) {
            throw new Error('Database not initialized. Call initialize() first.');
        }
        return this.db;
    }
    async insertFailure(failure) {
        const db = this.ensureDB();
        const stmt = db.prepare(`
      INSERT INTO failures (
        id, timestamp, task_id, task_intent, phase, failure_type,
        failing_agent, error_json, context_json, code_snapshot,
        resolution_json, analyzed, analysis_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
        stmt.run(failure.id, failure.timestamp.toISOString(), failure.taskId, failure.taskIntent, failure.phase, failure.failureType, failure.failingAgent, JSON.stringify(failure.error), JSON.stringify(failure.context), failure.codeSnapshot ?? null, failure.resolution ? JSON.stringify(failure.resolution) : null, failure.analyzed ? 1 : 0, failure.analysisId ?? null);
    }
    async getFailure(id) {
        const db = this.ensureDB();
        const stmt = db.prepare('SELECT * FROM failures WHERE id = ?');
        const row = stmt.get(id);
        return row ? this.rowToFailure(row) : null;
    }
    async updateFailure(id, updates) {
        const db = this.ensureDB();
        const setClauses = [];
        const values = [];
        if (updates.resolution !== undefined) {
            setClauses.push('resolution_json = ?');
            values.push(JSON.stringify(updates.resolution));
        }
        if (updates.analyzed !== undefined) {
            setClauses.push('analyzed = ?');
            values.push(updates.analyzed ? 1 : 0);
        }
        if (updates.analysisId !== undefined) {
            setClauses.push('analysis_id = ?');
            values.push(updates.analysisId);
        }
        if (setClauses.length === 0)
            return;
        values.push(id);
        const stmt = db.prepare(`UPDATE failures SET ${setClauses.join(', ')} WHERE id = ?`);
        stmt.run(...values);
    }
    async getUnanalyzedFailures(limit) {
        const db = this.ensureDB();
        const stmt = db.prepare(`
      SELECT * FROM failures
      WHERE analyzed = 0
      ORDER BY timestamp ASC
      LIMIT ?
    `);
        const rows = stmt.all(limit);
        return rows.map(row => this.rowToFailure(row));
    }
    async getFailuresByTaskId(taskId) {
        const db = this.ensureDB();
        const stmt = db.prepare('SELECT * FROM failures WHERE task_id = ?');
        const rows = stmt.all(taskId);
        return rows.map(row => this.rowToFailure(row));
    }
    async getFailuresByType(type) {
        const db = this.ensureDB();
        const stmt = db.prepare('SELECT * FROM failures WHERE failure_type = ?');
        const rows = stmt.all(type);
        return rows.map(row => this.rowToFailure(row));
    }
    async pruneOldFailures(retentionDays) {
        const db = this.ensureDB();
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - retentionDays);
        // First delete analyses for old failures
        const deleteAnalyses = db.prepare(`
      DELETE FROM analyses
      WHERE failure_case_id IN (
        SELECT id FROM failures WHERE timestamp < ?
      )
    `);
        deleteAnalyses.run(cutoff.toISOString());
        // Then delete failures
        const deleteFailures = db.prepare('DELETE FROM failures WHERE timestamp < ?');
        const result = deleteFailures.run(cutoff.toISOString());
        return result.changes;
    }
    async getFailureCount() {
        const db = this.ensureDB();
        const stmt = db.prepare('SELECT COUNT(*) as count FROM failures');
        const row = stmt.get();
        return row.count;
    }
    async insertAnalysis(analysis) {
        const db = this.ensureDB();
        const stmt = db.prepare(`
      INSERT INTO analyses (
        id, failure_case_id, analyzed_at, root_causes_json,
        lesson, preventative_measure, related_cases_json,
        confidence, ingested, context_entry_ids_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
        stmt.run(analysis.id, analysis.failureCaseId, analysis.analyzedAt.toISOString(), JSON.stringify(analysis.rootCauses), analysis.lesson, analysis.preventativeMeasure, JSON.stringify(analysis.relatedCases), analysis.confidence, analysis.ingested ? 1 : 0, analysis.contextEntryIds ? JSON.stringify(analysis.contextEntryIds) : null);
    }
    async getAnalysis(id) {
        const db = this.ensureDB();
        const stmt = db.prepare('SELECT * FROM analyses WHERE id = ?');
        const row = stmt.get(id);
        return row ? this.rowToAnalysis(row) : null;
    }
    async getAnalysisByFailureId(failureCaseId) {
        const db = this.ensureDB();
        const stmt = db.prepare('SELECT * FROM analyses WHERE failure_case_id = ?');
        const row = stmt.get(failureCaseId);
        return row ? this.rowToAnalysis(row) : null;
    }
    async updateAnalysis(id, updates) {
        const db = this.ensureDB();
        const setClauses = [];
        const values = [];
        if (updates.ingested !== undefined) {
            setClauses.push('ingested = ?');
            values.push(updates.ingested ? 1 : 0);
        }
        if (updates.contextEntryIds !== undefined) {
            setClauses.push('context_entry_ids_json = ?');
            values.push(JSON.stringify(updates.contextEntryIds));
        }
        if (setClauses.length === 0)
            return;
        values.push(id);
        const stmt = db.prepare(`UPDATE analyses SET ${setClauses.join(', ')} WHERE id = ?`);
        stmt.run(...values);
    }
    async getUningestedAnalyses(minConfidence) {
        const db = this.ensureDB();
        const stmt = db.prepare(`
      SELECT * FROM analyses
      WHERE ingested = 0 AND confidence >= ?
      ORDER BY confidence DESC
    `);
        const rows = stmt.all(minConfidence);
        return rows.map(row => this.rowToAnalysis(row));
    }
    rowToFailure(row) {
        return {
            id: row.id,
            timestamp: new Date(row.timestamp),
            taskId: row.task_id,
            taskIntent: row.task_intent,
            phase: row.phase,
            failureType: row.failure_type,
            failingAgent: row.failing_agent,
            error: JSON.parse(row.error_json),
            context: JSON.parse(row.context_json),
            codeSnapshot: row.code_snapshot ?? undefined,
            resolution: row.resolution_json ? JSON.parse(row.resolution_json) : undefined,
            analyzed: row.analyzed === 1,
            analysisId: row.analysis_id ?? undefined,
        };
    }
    rowToAnalysis(row) {
        return {
            id: row.id,
            failureCaseId: row.failure_case_id,
            analyzedAt: new Date(row.analyzed_at),
            rootCauses: JSON.parse(row.root_causes_json),
            lesson: row.lesson,
            preventativeMeasure: row.preventative_measure,
            relatedCases: JSON.parse(row.related_cases_json),
            confidence: row.confidence,
            ingested: row.ingested === 1,
            contextEntryIds: row.context_entry_ids_json
                ? JSON.parse(row.context_entry_ids_json)
                : undefined,
        };
    }
}
/**
 * Factory function to create the appropriate database implementation
 */
export function createFailureDB(config) {
    // Use memory implementation if no config or testing
    if (!config?.dbPath || process.env.NODE_ENV === 'test') {
        return new MemoryFailureDB();
    }
    return new SQLiteFailureDB(config);
}
//# sourceMappingURL=failure-db.js.map