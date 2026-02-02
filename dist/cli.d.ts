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
/** Extract flags and positional args from argv-style array */
export declare function parseFlags(rawArgs: string[]): {
    flags: Set<string>;
    args: string[];
};
//# sourceMappingURL=cli.d.ts.map