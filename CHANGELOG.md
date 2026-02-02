# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-02-02

### Added
- Initial release extracted from dev-infrastructure v2.0.0
- MCP server with 11 tools
- Global Context (RAG) module with 7 tools:
  - `context_status`, `context_search`, `context_list`, `context_get`
  - `context_add`, `context_delete`, `context_prune`
- Learning (Failure Capture) module with 4 tools:
  - `learning_status`, `learning_list_failures`, `learning_get_failure`, `learning_prune`
- Memory and ChromaDB providers for context storage
- SQLite persistence for failure capture
- YAML configuration support (`.dev-factory.yml`)
- CLI with `serve` command

### Technical
- TypeScript 5.7 with strict mode
- ESM module system
- Vitest for testing
- @modelcontextprotocol/sdk 1.0
