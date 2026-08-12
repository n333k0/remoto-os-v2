/**
 * Read-only MCP bridge for Codex and other MCP clients.
 *
 * This server exposes Remoto OS operational data without exposing credentials
 * or write actions. It speaks newline-delimited JSON-RPC over stdin/stdout.
 */
import readline from 'node:readline';
import { getBrainProvider } from '@/lib/brain';
import { allConnectorStatuses } from '@/lib/connectors';
import { getDb } from '@/lib/data';
import { readEnvLocal } from '@/lib/creds';
import { funnelSummary } from '@/lib/funnel';

type JsonObject = Record<string, unknown>;
type JsonRpcRequest = { jsonrpc?: string; id?: string | number | null; method?: string; params?: JsonObject };
type JsonRpcResponse = { jsonrpc: '2.0'; id: string | number | null; result?: JsonObject; error?: JsonObject };

type McpTool = {
  name: string;
  description: string;
  inputSchema: JsonObject;
  call: (args: JsonObject) => Promise<unknown>;
};

const json = (value: unknown) => JSON.stringify(value, null, 2);

// Codex launches MCP servers directly, outside Next.js, so load the same
// gitignored local settings that the dashboard uses.
for (const [key, value] of Object.entries(readEnvLocal())) {
  if (value && !process.env[key]) process.env[key] = value;
}

export const MCP_TOOLS: McpTool[] = [
  {
    name: 'remoto_agents',
    description: 'List all Remoto OS agents, roles, departments, status, and descriptions.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    async call() {
      const db = getDb();
      return db.agents.all().map(({ id, departmentId, name, role, status, tier, description, instance }) => ({
        id, departmentId, name, role, status, tier, description, instance,
      }));
    },
  },
  {
    name: 'remoto_connections',
    description: 'Report the honest live status of every Remoto OS connector. Secrets are never returned.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    async call() {
      return allConnectorStatuses();
    },
  },
  {
    name: 'remoto_search_brain',
    description: 'Search the Remoto OS G-Brain knowledge base and local markdown fallback.',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'The question or terms to search for.' } },
      required: ['query'],
      additionalProperties: false,
    },
    async call(args) {
      const query = typeof args.query === 'string' ? args.query.trim() : '';
      if (!query) return { error: 'query is required' };
      return { query, results: await getBrainProvider().search(query) };
    },
  },
  {
    name: 'remoto_metrics',
    description: 'Read the current Remoto OS operating metrics.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    async call() {
      return getDb().metrics.all();
    },
  },
  {
    name: 'remoto_funnel',
    description: 'Read the seeded or live client funnel journeys and summary.',
    inputSchema: {
      type: 'object',
      properties: { venture: { type: 'string', description: 'Optional venture filter, such as vantage or launchpad-cohort.' } },
      additionalProperties: false,
    },
    async call(args) {
      const venture = typeof args.venture === 'string' && args.venture ? args.venture : undefined;
      const journeys = getDb().funnel.journeys(venture as never);
      return { summary: funnelSummary(journeys), journeys };
    },
  },
  {
    name: 'remoto_tasks',
    description: 'List the current agent task board.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    async call() {
      return getDb().agentTasks.all();
    },
  },
];

function errorResponse(id: string | number | null, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

export async function mcpRequest(request: JsonRpcRequest): Promise<JsonRpcResponse | null> {
  const id = request.id ?? null;
  const method = request.method;
  if (!method) return errorResponse(id, -32600, 'Invalid Request');

  // Notifications have no response.
  if (request.id === undefined || request.id === null && method.startsWith('notifications/')) return null;

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'remoto-os', version: '1.0.0' },
      },
    };
  }
  if (method === 'ping') return { jsonrpc: '2.0', id, result: {} };
  if (method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        tools: MCP_TOOLS.map(({ name, description, inputSchema }) => ({
          name,
          description,
          inputSchema,
          annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
        })),
      },
    };
  }
  if (method === 'tools/call') {
    const name = request.params?.name;
    const args = (request.params?.arguments ?? {}) as JsonObject;
    const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
    if (!tool) return errorResponse(id, -32602, `Unknown tool: ${String(name)}`);
    try {
      const value = await tool.call(args);
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: json(value) }] } };
    } catch (error) {
      return {
        jsonrpc: '2.0',
        id,
        result: { isError: true, content: [{ type: 'text', text: error instanceof Error ? error.message : String(error) }] },
      };
    }
  }
  return errorResponse(id, -32601, `Method not found: ${method}`);
}

export function startMcpStdio(): void {
  const input = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  input.on('line', (line) => {
    void (async () => {
      try {
        const request = JSON.parse(line) as JsonRpcRequest;
        const response = await mcpRequest(request);
        if (response) process.stdout.write(`${JSON.stringify(response)}\n`);
      } catch (error) {
        process.stdout.write(`${JSON.stringify(errorResponse(null, -32700, error instanceof Error ? error.message : String(error)))}\n`);
      }
    })();
  });
}

if (process.env.REMOTO_MCP_STDIO === '1') startMcpStdio();
