/** Pre-commit quality checks */
export interface PreCommitConfig {
    lint?: boolean;
    typeCheck?: boolean;
}
/** Pre-push quality checks */
export interface PrePushConfig {
    tests?: 'required' | 'recommended' | 'off';
    coverageMin?: number;
}
/** Security quality checks */
export interface SecurityConfig {
    noSecrets?: boolean;
    dependencyAudit?: 'daily' | 'weekly' | 'off';
}
/** Quality gate thresholds */
export interface QualityGateConfig {
    enabled?: boolean;
    minCoverage?: number;
    maxLintErrors?: number;
    maxComplexity?: number;
    maxTypeErrors?: number;
}
/** Quality gates configuration */
export interface QualityConfig {
    preCommit?: PreCommitConfig;
    prePush?: PrePushConfig;
    security?: SecurityConfig;
    gate?: QualityGateConfig;
}
/** Project conventions */
export interface ConventionsConfig {
    commits?: string;
    testFramework?: string;
    language?: string;
}
/** Context entry types for global context */
export type ContextEntryType = 'architecture' | 'pattern' | 'style' | 'lesson' | 'anti-pattern';
/** ChromaDB store configuration */
export interface ChromaDBStoreConfig {
    persistDir: string;
    collectionName?: string;
    host?: string;
    port?: number;
}
/** Embedding configuration */
export interface EmbeddingConfig {
    provider: 'openai' | 'mistral' | 'local';
    model?: string;
    apiKey?: string;
    dimension?: number;
}
/** Retrieval configuration */
export interface RetrievalConfig {
    topK?: number;
    similarityThreshold?: number;
    recencyWeight?: number;
}
/** Ingestion configuration */
export interface IngestionConfig {
    artifactTypes?: ContextEntryType[];
    autoArchive?: boolean;
    maxAge?: number;
}
/** Auto-injection configuration for RAG */
export interface AutoInjectConfig {
    /** Whether auto-injection is enabled */
    enabled?: boolean;
    /** Maximum number of context entries to inject */
    topK?: number;
    /** Types of context entries to inject (defaults to all) */
    types?: ContextEntryType[];
}
/** Global context configuration */
export interface GlobalContextConfig {
    enabled?: boolean;
    provider?: 'chromadb' | 'memory';
    chromadb?: ChromaDBStoreConfig;
    embedding?: EmbeddingConfig;
    retrieval?: RetrievalConfig;
    ingestion?: IngestionConfig;
    /** Auto-inject relevant context into prompts */
    autoInject?: AutoInjectConfig;
}
/** Failure database configuration */
export interface FailureDBConfig {
    dbPath?: string;
    maxFailures?: number;
    retentionDays?: number;
}
/** Processor configuration (kept for backwards compatibility) */
export interface ProcessorConfig {
    processingInterval?: number;
    batchSize?: number;
    minConfidenceForIngestion?: number;
    concurrency?: number;
}
/** Learning module configuration */
export interface LearningConfig {
    enabled?: boolean;
    failureDB?: FailureDBConfig;
    processor?: ProcessorConfig;
}
/** Root configuration for .dev-factory.yml */
export interface DevFactoryConfig {
    version: 1;
    quality?: QualityConfig;
    conventions?: ConventionsConfig;
    globalContext?: GlobalContextConfig;
    learning?: LearningConfig;
}
//# sourceMappingURL=config.interface.d.ts.map