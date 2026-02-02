/**
 * Ingestion Service - Dev Infrastructure
 *
 * Extracts knowledge from completed tasks and stores it in the context store.
 * Parses phase results to identify architecture decisions, patterns, lessons, etc.
 */
import { createContextEntry } from './types.js';
/**
 * Default ingestion configuration
 */
const DEFAULT_INGESTION_CONFIG = {
    artifactTypes: ['architecture', 'pattern', 'style', 'lesson'],
    autoArchive: true,
    maxAge: 90,
};
/**
 * Patterns to identify different types of knowledge in content
 */
const EXTRACTION_PATTERNS = {
    architecture: [
        /(?:architecture|architectural)\s+(?:decision|choice|approach)/i,
        /(?:system|component|module)\s+(?:design|structure)/i,
        /(?:chose|decided|selected)\s+(?:to use|on)\s+(\w+)/i,
        /(?:separation of concerns|dependency injection|single responsibility)/i,
    ],
    pattern: [
        /(?:pattern|approach|technique)\s+(?:for|to)\s+/i,
        /(?:reusable|common)\s+(?:component|function|utility)/i,
        /(?:factory|singleton|observer|strategy|adapter)\s+pattern/i,
        /(?:best practice|standard approach)/i,
    ],
    style: [
        /(?:naming convention|code style|formatting)/i,
        /(?:prefer|use|follow)\s+\w+\s+(?:style|convention)/i,
        /(?:camelCase|snake_case|PascalCase|kebab-case)/i,
    ],
    lesson: [
        /(?:learned|discovered|found out)\s+that/i,
        /(?:important|key|crucial)\s+(?:insight|learning|takeaway)/i,
        /(?:worked well|effective approach|successful)/i,
        /(?:remember to|don't forget|make sure to)/i,
    ],
    'anti-pattern': [
        /(?:avoid|don't|never)\s+(?:use|do|implement)/i,
        /(?:anti-pattern|bad practice|mistake)/i,
        /(?:problem|issue|bug)\s+(?:caused by|due to)/i,
        /(?:deprecated|obsolete|outdated)/i,
    ],
};
/**
 * Keywords to extract for relevance metadata
 */
const KEYWORD_PATTERNS = [
    // Technical keywords
    /\b(API|REST|GraphQL|websocket|authentication|authorization)\b/gi,
    /\b(database|SQL|NoSQL|ORM|migration)\b/gi,
    /\b(cache|caching|redis|memcached)\b/gi,
    /\b(test|testing|unit|integration|e2e)\b/gi,
    /\b(component|service|controller|middleware)\b/gi,
    // Framework/library keywords
    /\b(React|Vue|Angular|Express|Fastify|Next\.?js)\b/gi,
    /\b(TypeScript|JavaScript|Node\.?js)\b/gi,
];
/**
 * IngestionService extracts and stores knowledge from task results
 */
export class IngestionService {
    store;
    embeddingProvider;
    config;
    constructor(options) {
        this.store = options.store;
        this.embeddingProvider = options.embeddingProvider;
        this.config = {
            ...DEFAULT_INGESTION_CONFIG,
            ...options.config,
        };
    }
    /**
     * Ingest knowledge from a completed task
     * @returns Number of entries created
     */
    async ingest(input) {
        const entries = [];
        // Process each phase result
        for (const [phase, result] of input.phaseResults) {
            if (result.status !== 'completed' && result.status !== 'approved') {
                continue;
            }
            const source = {
                taskId: input.task.id,
                phase,
                timestamp: new Date(),
            };
            // Extract from summary
            const summaryEntries = this.extractFromContent(result.summary, source, input.task.intent);
            entries.push(...summaryEntries);
            // Extract from artifacts based on phase
            for (const artifact of result.artifacts) {
                const artifactEntries = this.extractFromArtifact(artifact, phase, source, input.task.intent);
                entries.push(...artifactEntries);
            }
        }
        // Filter to configured types
        const filtered = entries.filter(e => this.config.artifactTypes.includes(e.type));
        // Deduplicate similar entries
        const deduplicated = this.deduplicateEntries(filtered);
        // Generate embeddings
        const withEmbeddings = await this.addEmbeddings(deduplicated);
        // Store entries
        if (withEmbeddings.length > 0) {
            await this.store.add(withEmbeddings);
        }
        // Auto-archive old entries if configured
        if (this.config.autoArchive && this.config.maxAge) {
            const cutoff = new Date();
            cutoff.setDate(cutoff.getDate() - this.config.maxAge);
            await this.store.prune(cutoff);
        }
        return withEmbeddings.length;
    }
    /**
     * Extract knowledge entries from content
     */
    extractFromContent(content, source, intent) {
        const entries = [];
        // Split into paragraphs/sections
        const sections = this.splitIntoSections(content);
        for (const section of sections) {
            if (section.length < 50)
                continue; // Skip very short sections
            // Try to classify the section
            const type = this.classifyContent(section);
            if (type) {
                const relevance = this.extractRelevance(section, intent);
                entries.push(createContextEntry({
                    type,
                    content: section.trim(),
                    source,
                    relevance,
                    metadata: { extractedFrom: 'content' },
                }));
            }
        }
        return entries;
    }
    /**
     * Extract knowledge from an artifact based on its type and phase
     */
    extractFromArtifact(artifact, phase, source, intent) {
        const entries = [];
        switch (phase) {
            case 'plan':
                // Plan artifacts often contain architecture decisions
                if (artifact.type === 'spec') {
                    entries.push(...this.extractArchitectureDecisions(artifact.content, source, intent));
                }
                break;
            case 'code':
                // Code artifacts can contain patterns
                if (artifact.type === 'code' && artifact.path) {
                    entries.push(...this.extractCodePatterns(artifact.content, artifact.path, source, intent));
                }
                break;
            case 'review':
                // Review artifacts often contain lessons and anti-patterns
                if (artifact.type === 'review') {
                    entries.push(...this.extractReviewInsights(artifact.content, source, intent));
                }
                break;
        }
        return entries;
    }
    /**
     * Extract architecture decisions from plan content
     */
    extractArchitectureDecisions(content, source, intent) {
        const entries = [];
        // Look for approach sections
        const approachMatch = content.match(/##\s*Approach\s*\n([\s\S]*?)(?=##|$)/i);
        if (approachMatch) {
            const relevance = this.extractRelevance(approachMatch[1], intent);
            entries.push(createContextEntry({
                type: 'architecture',
                content: approachMatch[1].trim(),
                source,
                relevance,
                metadata: { extractedFrom: 'plan-approach' },
            }));
        }
        // Look for explicit decision points
        const decisionMatches = content.matchAll(/(?:decided|chose|selected)\s+(?:to\s+)?([^.]+\.)/gi);
        for (const match of decisionMatches) {
            const relevance = this.extractRelevance(match[0], intent);
            entries.push(createContextEntry({
                type: 'architecture',
                content: match[0].trim(),
                source,
                relevance,
                metadata: { extractedFrom: 'plan-decision' },
            }));
        }
        return entries;
    }
    /**
     * Extract code patterns from code artifacts
     */
    extractCodePatterns(content, path, source, intent) {
        const entries = [];
        // Look for well-documented functions/classes
        const docMatches = content.matchAll(/\/\*\*[\s\S]*?\*\/\s*(?:export\s+)?(?:function|class|const|interface)\s+\w+/g);
        for (const match of docMatches) {
            if (match[0].length > 100) { // Only substantial documented items
                const relevance = this.extractRelevance(match[0], intent);
                relevance.filePatterns.push(this.pathToPattern(path));
                entries.push(createContextEntry({
                    type: 'pattern',
                    content: match[0],
                    source,
                    relevance,
                    metadata: { extractedFrom: 'code', path },
                }));
            }
        }
        return entries;
    }
    /**
     * Extract lessons and anti-patterns from review content
     */
    extractReviewInsights(content, source, intent) {
        const entries = [];
        // Look for issues section
        const issuesMatch = content.match(/##\s*Issues\s*\n([\s\S]*?)(?=##|$)/i);
        if (issuesMatch) {
            const issues = issuesMatch[1].split(/\n-\s+/).filter(i => i.trim().length > 10);
            for (const issue of issues) {
                const relevance = this.extractRelevance(issue, intent);
                entries.push(createContextEntry({
                    type: 'anti-pattern',
                    content: issue.trim(),
                    source,
                    relevance,
                    metadata: { extractedFrom: 'review-issues' },
                }));
            }
        }
        // Look for suggestions section
        const suggestionsMatch = content.match(/##\s*Suggestions\s*\n([\s\S]*?)(?=##|$)/i);
        if (suggestionsMatch) {
            const relevance = this.extractRelevance(suggestionsMatch[1], intent);
            entries.push(createContextEntry({
                type: 'lesson',
                content: suggestionsMatch[1].trim(),
                source,
                relevance,
                metadata: { extractedFrom: 'review-suggestions' },
            }));
        }
        return entries;
    }
    /**
     * Classify content into an entry type based on patterns
     */
    classifyContent(content) {
        // Check each type's patterns
        for (const [type, patterns] of Object.entries(EXTRACTION_PATTERNS)) {
            for (const pattern of patterns) {
                if (pattern.test(content)) {
                    return type;
                }
            }
        }
        return null;
    }
    /**
     * Extract relevance metadata from content
     */
    extractRelevance(content, intent) {
        const intents = [];
        const filePatterns = [];
        // Extract keywords from intent
        const intentWords = intent.toLowerCase().split(/\s+/).filter(w => w.length > 3);
        intents.push(...intentWords.slice(0, 5));
        // Extract keywords from content
        for (const pattern of KEYWORD_PATTERNS) {
            const matches = content.match(pattern);
            if (matches) {
                intents.push(...matches.map(m => m.toLowerCase()));
            }
        }
        // Extract file patterns from content
        const pathMatches = content.matchAll(/["`']([a-zA-Z0-9_\-./]+\.[a-zA-Z]+)["`']/g);
        for (const match of pathMatches) {
            const pattern = this.pathToPattern(match[1]);
            if (pattern && !filePatterns.includes(pattern)) {
                filePatterns.push(pattern);
            }
        }
        // Deduplicate
        return {
            intents: [...new Set(intents)],
            filePatterns: [...new Set(filePatterns)],
        };
    }
    /**
     * Convert a file path to a glob pattern
     */
    pathToPattern(path) {
        // Extract extension and create pattern
        const ext = path.split('.').pop();
        if (ext) {
            return `*.${ext}`;
        }
        return path;
    }
    /**
     * Split content into meaningful sections
     */
    splitIntoSections(content) {
        // Split on markdown headers or double newlines
        const sections = content.split(/(?=^##?\s+|\n\n)/gm);
        return sections.filter(s => s.trim().length > 0);
    }
    /**
     * Deduplicate entries with similar content
     */
    deduplicateEntries(entries) {
        const seen = new Set();
        const result = [];
        for (const entry of entries) {
            // Create a normalized key for deduplication
            const key = entry.content
                .toLowerCase()
                .replace(/\s+/g, ' ')
                .trim()
                .slice(0, 100);
            if (!seen.has(key)) {
                seen.add(key);
                result.push(entry);
            }
        }
        return result;
    }
    /**
     * Add embeddings to entries
     */
    async addEmbeddings(entries) {
        if (entries.length === 0)
            return [];
        const texts = entries.map(e => e.content);
        const embeddings = await this.embeddingProvider.embedBatch(texts);
        return entries.map((entry, i) => ({
            ...entry,
            embedding: embeddings[i],
        }));
    }
}
//# sourceMappingURL=ingestion.service.js.map