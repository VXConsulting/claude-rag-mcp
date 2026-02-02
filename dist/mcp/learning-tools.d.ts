/**
 * Learning MCP Tools - Dev Infrastructure
 *
 * Exposes the learning module (failure capture) via MCP.
 * Simplified: only failure storage and retrieval, no automatic RCI analysis.
 */
import type { Tool, CallToolResult } from '@modelcontextprotocol/sdk/types.js';
/** Tool names for the learning subsystem */
export declare const LEARNING_TOOL_NAMES: readonly ["learning_status", "learning_list_failures", "learning_get_failure", "learning_prune"];
export type LearningToolName = (typeof LEARNING_TOOL_NAMES)[number];
/**
 * Create MCP tool definitions for learning operations
 */
export declare function createLearningTools(): Tool[];
/**
 * Handle learning MCP tool calls
 */
export declare function handleLearningTool(toolName: string, args: Record<string, unknown>): Promise<CallToolResult>;
//# sourceMappingURL=learning-tools.d.ts.map