/**
 * Learning MCP Tools - Dev Infrastructure
 *
 * Exposes the learning module (failure capture) via MCP.
 * Simplified: only failure storage and retrieval, no automatic RCI analysis.
 */
import { getLearningService } from '../learning/index.js';
import { isFailureType } from '../learning/types.js';
/** Tool names for the learning subsystem */
export const LEARNING_TOOL_NAMES = [
    'learning_status',
    'learning_list_failures',
    'learning_get_failure',
    'learning_prune',
];
/**
 * Create MCP tool definitions for learning operations
 */
export function createLearningTools() {
    return [
        {
            name: 'learning_status',
            description: 'Get the status of the learning module: failure counts and configuration.',
            inputSchema: {
                type: 'object',
                properties: {},
            },
        },
        {
            name: 'learning_list_failures',
            description: 'List captured failures with optional filtering by type or task ID.',
            inputSchema: {
                type: 'object',
                properties: {
                    type: {
                        type: 'string',
                        description: 'Filter by failure type (test_failure, review_rejection, quality_gate_violation, timeout, agent_error, other)',
                    },
                    taskId: {
                        type: 'string',
                        description: 'Filter by task ID',
                    },
                    limit: {
                        type: 'number',
                        description: 'Maximum number of failures to return (default: 20)',
                    },
                },
            },
        },
        {
            name: 'learning_get_failure',
            description: 'Get detailed information about a specific failure case.',
            inputSchema: {
                type: 'object',
                properties: {
                    id: {
                        type: 'string',
                        description: 'The failure case ID',
                    },
                },
                required: ['id'],
            },
        },
        {
            name: 'learning_prune',
            description: 'Remove old failures based on retention policy.',
            inputSchema: {
                type: 'object',
                properties: {
                    retentionDays: {
                        type: 'number',
                        description: 'Days to retain (uses config default if not specified)',
                    },
                },
            },
        },
    ];
}
/**
 * Format a failure case for display
 */
function formatFailure(failure, verbose = false) {
    const lines = [
        `**ID:** ${failure.id}`,
        `**Type:** ${failure.failureType}`,
        `**Phase:** ${failure.phase}`,
        `**Agent:** ${failure.failingAgent}`,
        `**Task:** ${failure.taskIntent.slice(0, 100)}${failure.taskIntent.length > 100 ? '...' : ''}`,
        `**Time:** ${failure.timestamp.toISOString()}`,
        `**Error:** ${failure.error.message}`,
    ];
    if (verbose) {
        if (failure.error.stack) {
            lines.push(`**Stack:** ${failure.error.stack.slice(0, 500)}`);
        }
        if (failure.codeSnapshot) {
            lines.push(`**Code Snapshot:**\n\`\`\`\n${failure.codeSnapshot.slice(0, 1000)}\n\`\`\``);
        }
        if (failure.resolution) {
            lines.push(`**Resolution:** Attempt ${failure.resolution.attempt}, ${failure.resolution.success ? 'succeeded' : 'failed'}`);
        }
    }
    return lines.join('\n');
}
/**
 * Handle learning MCP tool calls
 */
export async function handleLearningTool(toolName, args) {
    const service = getLearningService();
    // Check if service is enabled
    if (!service.isEnabled()) {
        return {
            content: [{
                    type: 'text',
                    text: 'Learning module is not enabled. Enable it in your .dev-factory.yml:\n\n```yaml\nlearning:\n  enabled: true\n```',
                }],
            isError: true,
        };
    }
    const db = service.getDB();
    if (!db) {
        return {
            content: [{ type: 'text', text: 'Learning database not initialized.' }],
            isError: true,
        };
    }
    switch (toolName) {
        case 'learning_status': {
            const stats = await service.getStats();
            const config = service.getConfig();
            const text = [
                '## Learning Module Status',
                '',
                `**Enabled:** Yes`,
                `**Total Failures:** ${stats.failureCount}`,
                `**Unanalyzed:** ${stats.unanalyzedCount}`,
                '',
                '**Configuration:**',
                `- DB Path: ${config.failureDB.dbPath}`,
                `- Retention: ${config.failureDB.retentionDays} days`,
            ].join('\n');
            return {
                content: [
                    { type: 'text', text },
                    { type: 'text', text: JSON.stringify({ stats, config }) },
                ],
            };
        }
        case 'learning_list_failures': {
            const type = args.type;
            const taskId = args.taskId;
            const limit = args.limit ?? 20;
            let failures;
            if (taskId) {
                failures = await db.getFailuresByTaskId(taskId);
            }
            else if (type && isFailureType(type)) {
                failures = await db.getFailuresByType(type);
            }
            else {
                // Get unanalyzed failures as a reasonable default
                failures = await db.getUnanalyzedFailures(limit);
            }
            // Apply limit
            failures = failures.slice(0, limit);
            if (failures.length === 0) {
                return {
                    content: [{ type: 'text', text: 'No failures found matching criteria.' }],
                };
            }
            const lines = [
                `## Failures (${failures.length})`,
                '',
                ...failures.map((f, i) => `### ${i + 1}. ${f.failureType}\n${formatFailure(f)}`),
            ];
            const metadata = failures.map(f => ({
                id: f.id,
                type: f.failureType,
                phase: f.phase,
                agent: f.failingAgent,
                timestamp: f.timestamp.toISOString(),
            }));
            return {
                content: [
                    { type: 'text', text: lines.join('\n') },
                    { type: 'text', text: JSON.stringify({ count: failures.length, failures: metadata }) },
                ],
            };
        }
        case 'learning_get_failure': {
            const id = args.id;
            if (!id) {
                return {
                    content: [{ type: 'text', text: 'learning_get_failure requires an "id" parameter.' }],
                    isError: true,
                };
            }
            const failure = await db.getFailure(id);
            if (!failure) {
                return {
                    content: [{ type: 'text', text: `Failure not found: ${id}` }],
                    isError: true,
                };
            }
            const text = [
                '## Failure Details',
                '',
                formatFailure(failure, true),
            ].join('\n');
            return {
                content: [
                    { type: 'text', text },
                    { type: 'text', text: JSON.stringify(failure) },
                ],
            };
        }
        case 'learning_prune': {
            const retentionDays = args.retentionDays ?? undefined;
            let pruned;
            if (retentionDays !== undefined) {
                pruned = await db.pruneOldFailures(retentionDays);
            }
            else {
                pruned = await service.prune();
            }
            return {
                content: [
                    { type: 'text', text: `Pruned ${pruned} old failure(s).` },
                    { type: 'text', text: JSON.stringify({ pruned }) },
                ],
            };
        }
        default:
            return {
                content: [{ type: 'text', text: `Unknown learning tool: ${toolName}` }],
                isError: true,
            };
    }
}
//# sourceMappingURL=learning-tools.js.map