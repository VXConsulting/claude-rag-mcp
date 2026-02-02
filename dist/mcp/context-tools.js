/**
 * Context MCP Tools - Dev Infrastructure
 *
 * Exposes the global context module (agent memory) via MCP.
 * Allows inspection, search, and management of context entries.
 */
import { getGlobalContextService } from '../context/index.js';
import { isContextEntryType, createContextEntry } from '../context/types.js';
/** Tool names for the context subsystem */
export const CONTEXT_TOOL_NAMES = [
    'context_status',
    'context_search',
    'context_list',
    'context_get',
    'context_add',
    'context_delete',
    'context_prune',
];
/**
 * Create MCP tool definitions for context operations
 */
export function createContextTools() {
    return [
        {
            name: 'context_status',
            description: 'Get the status of the global context module: entry count, providers, and configuration.',
            inputSchema: {
                type: 'object',
                properties: {},
            },
        },
        {
            name: 'context_search',
            description: 'Search the global context using semantic similarity. Returns relevant patterns, lessons, and architectural knowledge.',
            inputSchema: {
                type: 'object',
                properties: {
                    query: {
                        type: 'string',
                        description: 'The search query (intent, task description, or keywords)',
                    },
                    types: {
                        type: 'array',
                        items: { type: 'string' },
                        description: 'Filter by entry types (architecture, pattern, style, lesson, anti-pattern)',
                    },
                    topK: {
                        type: 'number',
                        description: 'Maximum number of results (default: 10)',
                    },
                },
                required: ['query'],
            },
        },
        {
            name: 'context_list',
            description: 'List context entries with optional filtering by type.',
            inputSchema: {
                type: 'object',
                properties: {
                    type: {
                        type: 'string',
                        description: 'Filter by entry type (architecture, pattern, style, lesson, anti-pattern)',
                    },
                    limit: {
                        type: 'number',
                        description: 'Maximum number of entries to return (default: 20)',
                    },
                },
            },
        },
        {
            name: 'context_get',
            description: 'Get detailed information about a specific context entry.',
            inputSchema: {
                type: 'object',
                properties: {
                    id: {
                        type: 'string',
                        description: 'The context entry ID',
                    },
                },
                required: ['id'],
            },
        },
        {
            name: 'context_add',
            description: 'Add a new entry to the global context manually.',
            inputSchema: {
                type: 'object',
                properties: {
                    type: {
                        type: 'string',
                        description: 'Entry type: architecture, pattern, style, lesson, or anti-pattern',
                    },
                    content: {
                        type: 'string',
                        description: 'The knowledge content to store',
                    },
                    intents: {
                        type: 'array',
                        items: { type: 'string' },
                        description: 'Keywords/intents this entry is relevant to',
                    },
                    filePatterns: {
                        type: 'array',
                        items: { type: 'string' },
                        description: 'File patterns this entry applies to (e.g., "*.ts", "src/api/**")',
                    },
                },
                required: ['type', 'content'],
            },
        },
        {
            name: 'context_delete',
            description: 'Delete context entries by ID.',
            inputSchema: {
                type: 'object',
                properties: {
                    ids: {
                        type: 'array',
                        items: { type: 'string' },
                        description: 'List of entry IDs to delete',
                    },
                },
                required: ['ids'],
            },
        },
        {
            name: 'context_prune',
            description: 'Remove old context entries based on age.',
            inputSchema: {
                type: 'object',
                properties: {
                    olderThanDays: {
                        type: 'number',
                        description: 'Delete entries older than this many days (default: 90)',
                    },
                },
            },
        },
    ];
}
/**
 * Format a context entry for display
 */
function formatEntry(entry, verbose = false) {
    const lines = [
        `**ID:** ${entry.id}`,
        `**Type:** ${entry.type}`,
        `**Created:** ${entry.createdAt.toISOString()}`,
        entry.lastAccessedAt ? `**Last Accessed:** ${entry.lastAccessedAt.toISOString()}` : '',
        `**Content:** ${entry.content.slice(0, 200)}${entry.content.length > 200 ? '...' : ''}`,
    ].filter(Boolean);
    if (verbose) {
        lines.push(`**Full Content:**\n${entry.content}`);
        if (entry.relevance.intents.length > 0) {
            lines.push(`**Intents:** ${entry.relevance.intents.join(', ')}`);
        }
        if (entry.relevance.filePatterns.length > 0) {
            lines.push(`**File Patterns:** ${entry.relevance.filePatterns.join(', ')}`);
        }
        if (entry.source.taskId) {
            lines.push(`**Source Task:** ${entry.source.taskId}`);
        }
        if (entry.source.phase) {
            lines.push(`**Source Phase:** ${entry.source.phase}`);
        }
    }
    return lines.join('\n');
}
/**
 * Format a retrieved context with score
 */
function formatRetrievedContext(retrieved, index) {
    const scorePercent = (retrieved.score * 100).toFixed(0);
    const breakdown = retrieved.scoreBreakdown
        ? ` (sim: ${(retrieved.scoreBreakdown.similarity * 100).toFixed(0)}%, rec: ${(retrieved.scoreBreakdown.recency * 100).toFixed(0)}%, boost: ${(retrieved.scoreBreakdown.typeBoost * 100).toFixed(0)}%)`
        : '';
    return [
        `### ${index + 1}. [${retrieved.entry.type}] Score: ${scorePercent}%${breakdown}`,
        formatEntry(retrieved.entry),
    ].join('\n');
}
/**
 * Handle context MCP tool calls
 */
export async function handleContextTool(toolName, args) {
    const service = getGlobalContextService();
    // Check if service is enabled
    if (!service.isEnabled()) {
        return {
            content: [{
                    type: 'text',
                    text: 'Global context module is not enabled. Enable it in your dev-factory.yaml:\n\n```yaml\nglobalContext:\n  enabled: true\n  provider: memory\n```',
                }],
            isError: true,
        };
    }
    const store = service.getStore();
    if (!store) {
        return {
            content: [{ type: 'text', text: 'Context store not initialized.' }],
            isError: true,
        };
    }
    switch (toolName) {
        case 'context_status': {
            const status = await service.getStatus();
            const text = [
                '## Global Context Status',
                '',
                `**Enabled:** ${status.enabled ? 'Yes' : 'No'}`,
                `**Initialized:** ${status.initialized ? 'Yes' : 'No'}`,
                `**Store Provider:** ${status.provider}`,
                `**Embedding Provider:** ${status.embeddingProvider}`,
                `**Total Entries:** ${status.entryCount}`,
            ].join('\n');
            return {
                content: [
                    { type: 'text', text },
                    { type: 'text', text: JSON.stringify(status) },
                ],
            };
        }
        case 'context_search': {
            const query = args.query;
            if (!query) {
                return {
                    content: [{ type: 'text', text: 'context_search requires a "query" parameter.' }],
                    isError: true,
                };
            }
            const types = args.types;
            const topK = args.topK ?? 10;
            // Validate types if provided
            const validTypes = types?.filter(isContextEntryType);
            const results = await service.retrieve({
                intent: query,
                types: validTypes,
                topK,
            });
            if (results.length === 0) {
                return {
                    content: [{ type: 'text', text: `No context entries found matching: "${query}"` }],
                };
            }
            const lines = [
                `## Search Results for: "${query}"`,
                `Found ${results.length} relevant entries`,
                '',
                ...results.map((r, i) => formatRetrievedContext(r, i)),
            ];
            const metadata = results.map(r => ({
                id: r.entry.id,
                type: r.entry.type,
                score: r.score,
                preview: r.entry.content.slice(0, 100),
            }));
            return {
                content: [
                    { type: 'text', text: lines.join('\n') },
                    { type: 'text', text: JSON.stringify({ count: results.length, results: metadata }) },
                ],
            };
        }
        case 'context_list': {
            const type = args.type;
            const limit = args.limit ?? 20;
            // Validate type if provided
            const types = type && isContextEntryType(type)
                ? [type]
                : undefined;
            const queryResults = await store.query({
                types,
                limit,
            });
            if (queryResults.length === 0) {
                return {
                    content: [{ type: 'text', text: type ? `No entries of type "${type}" found.` : 'No context entries found.' }],
                };
            }
            const lines = [
                `## Context Entries${type ? ` (type: ${type})` : ''}`,
                `Total: ${queryResults.length}`,
                '',
                ...queryResults.map((r, i) => `### ${i + 1}. ${r.entry.type}\n${formatEntry(r.entry)}`),
            ];
            const metadata = queryResults.map(r => ({
                id: r.entry.id,
                type: r.entry.type,
                created: r.entry.createdAt.toISOString(),
                preview: r.entry.content.slice(0, 100),
            }));
            return {
                content: [
                    { type: 'text', text: lines.join('\n') },
                    { type: 'text', text: JSON.stringify({ count: queryResults.length, entries: metadata }) },
                ],
            };
        }
        case 'context_get': {
            const id = args.id;
            if (!id) {
                return {
                    content: [{ type: 'text', text: 'context_get requires an "id" parameter.' }],
                    isError: true,
                };
            }
            const entry = await store.get(id);
            if (!entry) {
                return {
                    content: [{ type: 'text', text: `Context entry not found: ${id}` }],
                    isError: true,
                };
            }
            // Touch the entry to update lastAccessedAt
            await store.touch(id);
            const text = [
                '## Context Entry Details',
                '',
                formatEntry(entry, true),
            ].join('\n');
            return {
                content: [
                    { type: 'text', text },
                    { type: 'text', text: JSON.stringify(entry) },
                ],
            };
        }
        case 'context_add': {
            const type = args.type;
            const content = args.content;
            const intents = args.intents ?? [];
            const filePatterns = args.filePatterns ?? [];
            if (!type || !content) {
                return {
                    content: [{ type: 'text', text: 'context_add requires "type" and "content" parameters.' }],
                    isError: true,
                };
            }
            if (!isContextEntryType(type)) {
                return {
                    content: [{
                            type: 'text',
                            text: `Invalid type: "${type}". Must be one of: architecture, pattern, style, lesson, anti-pattern`,
                        }],
                    isError: true,
                };
            }
            const entry = createContextEntry({
                type,
                content,
                relevance: { intents, filePatterns },
                source: { timestamp: new Date() },
            });
            await store.add([entry]);
            return {
                content: [
                    { type: 'text', text: `Context entry added successfully.\n\n**ID:** ${entry.id}\n**Type:** ${type}` },
                    { type: 'text', text: JSON.stringify({ id: entry.id, type, success: true }) },
                ],
            };
        }
        case 'context_delete': {
            const ids = args.ids;
            if (!ids || !Array.isArray(ids) || ids.length === 0) {
                return {
                    content: [{ type: 'text', text: 'context_delete requires an "ids" array parameter.' }],
                    isError: true,
                };
            }
            await store.delete(ids);
            return {
                content: [
                    { type: 'text', text: `Deleted ${ids.length} context entry(ies).` },
                    { type: 'text', text: JSON.stringify({ deleted: ids.length, ids }) },
                ],
            };
        }
        case 'context_prune': {
            const olderThanDays = args.olderThanDays ?? 90;
            const cutoff = new Date();
            cutoff.setDate(cutoff.getDate() - olderThanDays);
            const pruned = await store.prune(cutoff);
            return {
                content: [
                    { type: 'text', text: `Pruned ${pruned} context entry(ies) older than ${olderThanDays} days.` },
                    { type: 'text', text: JSON.stringify({ pruned, olderThanDays }) },
                ],
            };
        }
        default:
            return {
                content: [{ type: 'text', text: `Unknown context tool: ${toolName}` }],
                isError: true,
            };
    }
}
//# sourceMappingURL=context-tools.js.map