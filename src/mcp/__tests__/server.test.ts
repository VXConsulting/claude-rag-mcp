import { describe, it, expect } from 'vitest';

import { createLearningTools } from '../learning-tools.js';
import { createContextTools } from '../context-tools.js';

describe('MCP Learning Tools', () => {
  it('should return tool definitions for learning operations', () => {
    const tools = createLearningTools();

    const names = tools.map((t) => t.name);
    expect(names).toContain('learning_status');
    expect(names).toContain('learning_list_failures');
    expect(names).toContain('learning_get_failure');
    expect(names).toContain('learning_prune');
    expect(names).toHaveLength(4);
  });

  it('should have proper schema for learning_get_failure', () => {
    const tools = createLearningTools();
    const getFailure = tools.find((t) => t.name === 'learning_get_failure');

    expect(getFailure).toBeDefined();
    expect(getFailure?.inputSchema.type).toBe('object');
    expect(getFailure?.inputSchema.properties).toHaveProperty('id');
    expect(getFailure?.inputSchema.required).toContain('id');
  });
});

describe('MCP Context Tools', () => {
  it('should return tool definitions for context operations', () => {
    const tools = createContextTools();

    const names = tools.map((t) => t.name);
    expect(names).toContain('context_status');
    expect(names).toContain('context_search');
    expect(names).toContain('context_list');
    expect(names).toContain('context_get');
    expect(names).toContain('context_add');
    expect(names).toContain('context_delete');
    expect(names).toContain('context_prune');
    expect(names).toHaveLength(7);
  });

  it('should have proper schema for context_search', () => {
    const tools = createContextTools();
    const search = tools.find((t) => t.name === 'context_search');

    expect(search).toBeDefined();
    expect(search?.inputSchema.type).toBe('object');
    expect(search?.inputSchema.properties).toHaveProperty('query');
    expect(search?.inputSchema.required).toContain('query');
  });
});
