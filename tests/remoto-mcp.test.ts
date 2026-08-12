import { describe, expect, test } from 'vitest';
import { mcpRequest, MCP_TOOLS } from '@/scripts/remoto-mcp';

describe('Remoto OS MCP bridge', () => {
  test('advertises read-only operations tools', () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(names).toContain('remoto_agents');
    expect(names).toContain('remoto_connections');
    expect(names).toContain('remoto_search_brain');
    expect(names).toContain('remoto_funnel');
    expect(names).not.toContain('remoto_send_email');
  });

  test('handles MCP initialization and tool listing', async () => {
    const initialized = await mcpRequest({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
    expect((initialized?.result as { serverInfo?: { name?: string } })?.serverInfo?.name).toBe('remoto-os');

    const listed = await mcpRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
    expect(listed?.result?.tools).toHaveLength(MCP_TOOLS.length);
  });

  test('returns seeded agent data through a tool call', async () => {
    const response = await mcpRequest({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'remoto_agents', arguments: {} },
    });
    const text = ((response?.result as { content?: Array<{ text?: string }> })?.content?.[0]?.text ?? '');
    expect(text).toContain('Sales Agent');
    expect(response?.result?.isError).not.toBe(true);
  });
});
