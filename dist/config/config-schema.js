/**
 * Zod schema for DevFactoryConfig validation
 *
 * Simplified in v2.0.0: orchestration removed in favor of native Claude Code.
 * Only RAG context and failure capture remain.
 */
import { z } from 'zod';
const preCommitConfigSchema = z.object({
    lint: z.boolean().optional(),
    typeCheck: z.boolean().optional(),
});
const prePushConfigSchema = z.object({
    tests: z.enum(['required', 'recommended', 'off']).optional(),
    coverageMin: z.number().min(0).max(100).optional(),
});
const securityConfigSchema = z.object({
    noSecrets: z.boolean().optional(),
    dependencyAudit: z.enum(['daily', 'weekly', 'off']).optional(),
});
const qualityGateConfigSchema = z.object({
    enabled: z.boolean().optional(),
    minCoverage: z.number().min(0).max(100).optional(),
    maxLintErrors: z.number().min(0).optional(),
    maxComplexity: z.number().min(1).optional(),
    maxTypeErrors: z.number().min(0).optional(),
});
const qualityConfigSchema = z.object({
    preCommit: preCommitConfigSchema.optional(),
    prePush: prePushConfigSchema.optional(),
    security: securityConfigSchema.optional(),
    gate: qualityGateConfigSchema.optional(),
});
const conventionsConfigSchema = z.object({
    commits: z.string().optional(),
    testFramework: z.string().optional(),
    language: z.string().optional(),
});
const contextEntryTypeSchema = z.enum([
    'architecture',
    'pattern',
    'style',
    'lesson',
    'anti-pattern',
]);
const chromaDBStoreConfigSchema = z.object({
    persistDir: z.string(),
    collectionName: z.string().optional(),
    host: z.string().optional(),
    port: z.number().min(1).max(65535).optional(),
});
const embeddingConfigSchema = z.object({
    provider: z.enum(['openai', 'mistral', 'local']),
    model: z.string().optional(),
    apiKey: z.string().optional(),
    dimension: z.number().min(1).optional(),
});
const retrievalConfigSchema = z.object({
    topK: z.number().min(1).max(50).optional(),
    similarityThreshold: z.number().min(0).max(1).optional(),
    recencyWeight: z.number().min(0).max(1).optional(),
});
const ingestionConfigSchema = z.object({
    artifactTypes: z.array(contextEntryTypeSchema).optional(),
    autoArchive: z.boolean().optional(),
    maxAge: z.number().min(1).optional(),
});
const autoInjectConfigSchema = z.object({
    enabled: z.boolean().optional(),
    topK: z.number().min(1).max(20).optional(),
    types: z.array(contextEntryTypeSchema).optional(),
});
const globalContextConfigSchema = z.object({
    enabled: z.boolean().optional(),
    provider: z.enum(['chromadb', 'memory']).optional(),
    chromadb: chromaDBStoreConfigSchema.optional(),
    embedding: embeddingConfigSchema.optional(),
    retrieval: retrievalConfigSchema.optional(),
    ingestion: ingestionConfigSchema.optional(),
    autoInject: autoInjectConfigSchema.optional(),
});
const failureDBConfigSchema = z.object({
    dbPath: z.string().optional(),
    maxFailures: z.number().min(100).max(10000).optional(),
    retentionDays: z.number().min(7).max(365).optional(),
});
const processorConfigSchema = z.object({
    processingInterval: z.number().min(10000).max(3600000).optional(),
    batchSize: z.number().min(1).max(20).optional(),
    minConfidenceForIngestion: z.number().min(0).max(1).optional(),
    concurrency: z.number().min(1).max(5).optional(),
});
const learningConfigSchema = z.object({
    enabled: z.boolean().optional(),
    failureDB: failureDBConfigSchema.optional(),
    processor: processorConfigSchema.optional(),
});
export const devFactoryConfigSchema = z.object({
    version: z.literal(1),
    quality: qualityConfigSchema.optional(),
    conventions: conventionsConfigSchema.optional(),
    globalContext: globalContextConfigSchema.optional(),
    learning: learningConfigSchema.optional(),
});
//# sourceMappingURL=config-schema.js.map