/**
 * Zod schema for DevFactoryConfig validation
 *
 * Simplified in v2.0.0: orchestration removed in favor of native Claude Code.
 * Only RAG context and failure capture remain.
 */
import { z } from 'zod';
export declare const devFactoryConfigSchema: z.ZodObject<{
    version: z.ZodLiteral<1>;
    quality: z.ZodOptional<z.ZodObject<{
        preCommit: z.ZodOptional<z.ZodObject<{
            lint: z.ZodOptional<z.ZodBoolean>;
            typeCheck: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>>;
        prePush: z.ZodOptional<z.ZodObject<{
            tests: z.ZodOptional<z.ZodEnum<{
                required: "required";
                recommended: "recommended";
                off: "off";
            }>>;
            coverageMin: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>;
        security: z.ZodOptional<z.ZodObject<{
            noSecrets: z.ZodOptional<z.ZodBoolean>;
            dependencyAudit: z.ZodOptional<z.ZodEnum<{
                off: "off";
                daily: "daily";
                weekly: "weekly";
            }>>;
        }, z.core.$strip>>;
        gate: z.ZodOptional<z.ZodObject<{
            enabled: z.ZodOptional<z.ZodBoolean>;
            minCoverage: z.ZodOptional<z.ZodNumber>;
            maxLintErrors: z.ZodOptional<z.ZodNumber>;
            maxComplexity: z.ZodOptional<z.ZodNumber>;
            maxTypeErrors: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
    conventions: z.ZodOptional<z.ZodObject<{
        commits: z.ZodOptional<z.ZodString>;
        testFramework: z.ZodOptional<z.ZodString>;
        language: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    globalContext: z.ZodOptional<z.ZodObject<{
        enabled: z.ZodOptional<z.ZodBoolean>;
        provider: z.ZodOptional<z.ZodEnum<{
            chromadb: "chromadb";
            memory: "memory";
        }>>;
        chromadb: z.ZodOptional<z.ZodObject<{
            persistDir: z.ZodString;
            collectionName: z.ZodOptional<z.ZodString>;
            host: z.ZodOptional<z.ZodString>;
            port: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>;
        embedding: z.ZodOptional<z.ZodObject<{
            provider: z.ZodEnum<{
                openai: "openai";
                mistral: "mistral";
                local: "local";
            }>;
            model: z.ZodOptional<z.ZodString>;
            apiKey: z.ZodOptional<z.ZodString>;
            dimension: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>;
        retrieval: z.ZodOptional<z.ZodObject<{
            topK: z.ZodOptional<z.ZodNumber>;
            similarityThreshold: z.ZodOptional<z.ZodNumber>;
            recencyWeight: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>;
        ingestion: z.ZodOptional<z.ZodObject<{
            artifactTypes: z.ZodOptional<z.ZodArray<z.ZodEnum<{
                architecture: "architecture";
                pattern: "pattern";
                style: "style";
                lesson: "lesson";
                "anti-pattern": "anti-pattern";
            }>>>;
            autoArchive: z.ZodOptional<z.ZodBoolean>;
            maxAge: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>;
        autoInject: z.ZodOptional<z.ZodObject<{
            enabled: z.ZodOptional<z.ZodBoolean>;
            topK: z.ZodOptional<z.ZodNumber>;
            types: z.ZodOptional<z.ZodArray<z.ZodEnum<{
                architecture: "architecture";
                pattern: "pattern";
                style: "style";
                lesson: "lesson";
                "anti-pattern": "anti-pattern";
            }>>>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
    learning: z.ZodOptional<z.ZodObject<{
        enabled: z.ZodOptional<z.ZodBoolean>;
        failureDB: z.ZodOptional<z.ZodObject<{
            dbPath: z.ZodOptional<z.ZodString>;
            maxFailures: z.ZodOptional<z.ZodNumber>;
            retentionDays: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>;
        processor: z.ZodOptional<z.ZodObject<{
            processingInterval: z.ZodOptional<z.ZodNumber>;
            batchSize: z.ZodOptional<z.ZodNumber>;
            minConfidenceForIngestion: z.ZodOptional<z.ZodNumber>;
            concurrency: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type ValidatedDevFactoryConfig = z.infer<typeof devFactoryConfigSchema>;
//# sourceMappingURL=config-schema.d.ts.map