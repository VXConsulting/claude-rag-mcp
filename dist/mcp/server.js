/**
 * MCP Server - Dev Infrastructure
 *
 * Simplified MCP server exposing RAG context and failure capture.
 * Factory orchestration removed in favor of native Claude Code orchestration.
 *
 * Tool categories:
 * - Context: 7 tools (context_*)
 * - Learning: 4 tools (learning_*)
 *
 * Total: 11 tools
 */
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema, } from '@modelcontextprotocol/sdk/types.js';
import { loadConfig } from '../config/config-loader.js';
import { getGlobalContextService, DEFAULT_CONTEXT_CONFIG } from '../context/index.js';
import { getLearningService, DEFAULT_LEARNING_CONFIG } from '../learning/index.js';
import { getVersion } from '../version.js';
import { createLearningTools, handleLearningTool, LEARNING_TOOL_NAMES } from './learning-tools.js';
import { createContextTools, handleContextTool, CONTEXT_TOOL_NAMES } from './context-tools.js';
/**
 * Start the MCP server
 */
export async function startMcpServer() {
    const server = new Server({
        name: 'dev-infrastructure',
        version: getVersion(),
    }, {
        capabilities: {
            tools: {},
        },
    });
    const loadedConfig = loadConfig(process.cwd());
    const learningTools = createLearningTools();
    const contextTools = createContextTools();
    // Initialize Global Context Service if enabled
    const userContextConfig = loadedConfig?.globalContext;
    if (userContextConfig?.enabled) {
        const contextService = getGlobalContextService({
            ...DEFAULT_CONTEXT_CONFIG,
            enabled: true,
            provider: userContextConfig.provider ?? DEFAULT_CONTEXT_CONFIG.provider,
            chromadb: userContextConfig.chromadb,
            embedding: userContextConfig.embedding,
            retrieval: {
                ...DEFAULT_CONTEXT_CONFIG.retrieval,
                ...userContextConfig.retrieval,
            },
            ingestion: {
                ...DEFAULT_CONTEXT_CONFIG.ingestion,
                ...userContextConfig.ingestion,
            },
        });
        await contextService.initialize();
        console.error('Global Context Service initialized');
    }
    // Initialize Learning Service if enabled
    const userLearningConfig = loadedConfig?.learning;
    if (userLearningConfig?.enabled) {
        const learningService = getLearningService({
            ...DEFAULT_LEARNING_CONFIG,
            enabled: true,
            failureDB: {
                ...DEFAULT_LEARNING_CONFIG.failureDB,
                ...userLearningConfig.failureDB,
            },
            processor: {
                ...DEFAULT_LEARNING_CONFIG.processor,
                ...userLearningConfig.processor,
            },
        });
        await learningService.initialize();
        console.error('Learning Service initialized');
    }
    // List available tools (11 total)
    server.setRequestHandler(ListToolsRequestSchema, async () => ({
        tools: [...learningTools, ...contextTools],
    }));
    // Handle tool calls
    server.setRequestHandler(CallToolRequestSchema, async (request) => {
        const { name, arguments: args } = request.params;
        // Check if this is a learning tool
        if (LEARNING_TOOL_NAMES.includes(name)) {
            return handleLearningTool(name, args ?? {});
        }
        // Check if this is a context tool
        if (CONTEXT_TOOL_NAMES.includes(name)) {
            return handleContextTool(name, args ?? {});
        }
        // Unknown tool
        const allTools = [
            ...LEARNING_TOOL_NAMES,
            ...CONTEXT_TOOL_NAMES,
        ];
        return {
            content: [
                {
                    type: 'text',
                    text: `Unknown tool: ${name}. Available tools: ${allTools.join(', ')}`,
                },
            ],
            isError: true,
        };
    });
    // Connect via stdio
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error('Dev Infrastructure MCP Server started (11 tools available)');
}
//# sourceMappingURL=server.js.map