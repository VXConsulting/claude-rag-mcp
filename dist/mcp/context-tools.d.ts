/**
 * Context MCP Tools - Dev Infrastructure
 *
 * Exposes the global context module (agent memory) via MCP.
 * Allows inspection, search, and management of context entries.
 */
import type { Tool, CallToolResult } from '@modelcontextprotocol/sdk/types.js';
/** Tool names for the context subsystem */
export declare const CONTEXT_TOOL_NAMES: readonly ["context_status", "context_search", "context_list", "context_get", "context_add", "context_delete", "context_prune"];
export type ContextToolName = (typeof CONTEXT_TOOL_NAMES)[number];
/**
 * Create MCP tool definitions for context operations
 */
export declare function createContextTools(): Tool[];
/**
 * Handle context MCP tool calls
 */
export declare function handleContextTool(toolName: string, args: Record<string, unknown>): Promise<CallToolResult>;
//# sourceMappingURL=context-tools.d.ts.map