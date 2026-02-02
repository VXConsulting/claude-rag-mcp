#!/usr/bin/env node
/**
 * CLI Entry Point - Dev Infrastructure
 *
 * Simplified CLI for the MCP server.
 *
 * Usage:
 *   dev-infrastructure serve    Start MCP server
 *
 * Flags:
 *   --version, -v   Show version
 *   --help, -h      Show help
 */
import { startMcpServer } from './mcp/server.js';
import { getVersion } from './version.js';
/** Known flag tokens */
const KNOWN_FLAGS = new Set(['--version', '-v', '--help', '-h']);
/** Extract flags and positional args from argv-style array */
export function parseFlags(rawArgs) {
    const flags = new Set();
    const args = [];
    for (const arg of rawArgs) {
        if (KNOWN_FLAGS.has(arg)) {
            flags.add(arg);
        }
        else {
            args.push(arg);
        }
    }
    return { flags, args };
}
function getHelpText() {
    return [
        'Dev Infrastructure - RAG Context & Learning',
        '',
        'Usage:',
        '  dev-infrastructure serve    Start MCP server',
        '',
        'Flags:',
        '  --version, -v   Show version',
        '  --help, -h      Show help',
        '',
        'MCP Tools (11 total):',
        '  Context (7):  context_status, context_search, context_list,',
        '                context_get, context_add, context_delete, context_prune',
        '  Learning (4): learning_status, learning_list_failures,',
        '                learning_get_failure, learning_prune',
    ].join('\n');
}
async function main() {
    const { flags, args } = parseFlags(process.argv.slice(2));
    // Handle global flags
    if (flags.has('--version') || flags.has('-v')) {
        console.log(getVersion());
        return;
    }
    if (flags.has('--help') || flags.has('-h')) {
        console.log(getHelpText());
        return;
    }
    const command = args[0] ?? '';
    if (command === 'serve') {
        await startMcpServer();
        return;
    }
    // Default: show help
    console.log(getHelpText());
}
const isDirectExecution = !process.env.VITEST;
if (isDirectExecution) {
    main().catch(error => {
        console.error('Error:', error.message);
        process.exit(1);
    });
}
//# sourceMappingURL=cli.js.map