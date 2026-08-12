/**
 * LLM connector for agent and Conductor chat.
 *
 * Providers:
 * - gateway: Vercel AI Gateway, metered API usage
 * - ollama: local Ollama, no API key or per-message charge
 * - codex: the locally installed Codex CLI, using its own ChatGPT OAuth login
 * - stub: deterministic offline provider for tests
 */
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { asSchema } from 'ai';
import { z } from 'zod';
import { CRED_FILES, resolveCred } from '@/lib/creds';
import type { ConnectorStatus } from '@/lib/connectors/types';

const execFileAsync = promisify(execFile);

function runCodex(args: string[], timeoutMs: number): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn('codex', args, { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error('Codex CLI timed out'));
    }, timeoutMs);
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
      if (stdout.length > 2 * 1024 * 1024) child.kill('SIGTERM');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
      if (stderr.length > 2 * 1024 * 1024) child.kill('SIGTERM');
    });
    child.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`exit ${code}: ${stderr.slice(-800)}`));
    });
    // Codex reads stdin even when a prompt argument is supplied. Closing it is
    // required when launched by the Next server, which is not interactive.
    child.stdin.end();
  });
}
const GATEWAY_KEY = 'AI_GATEWAY_API_KEY';
const DEFAULT_GATEWAY_MODEL = 'anthropic/claude-sonnet-5';
const DEFAULT_OLLAMA_MODEL = 'qwen2.5-coder:7b';
const DEFAULT_OLLAMA_URL = 'http://127.0.0.1:11434';

type OllamaMessage = {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_calls?: Array<{ function: { name: string; arguments: Record<string, unknown> } }>;
};

export type LlmRole = 'system' | 'user' | 'assistant' | 'tool';
export type LlmMessage = { role: LlmRole; content: string };

export type LlmToolSpec = {
  name: string;
  description: string;
  parameters: z.ZodTypeAny;
  execute: (args: Record<string, unknown>) => Promise<unknown>;
};

export type LlmToolCall = { name: string; args: unknown; result: unknown };

export type LlmChatRequest = {
  system?: string;
  messages: LlmMessage[];
  tools?: LlmToolSpec[];
  model?: string;
};

export type LlmChatResult = { text: string; toolCalls: LlmToolCall[] };

export interface LlmProvider {
  name: string;
  chat(req: LlmChatRequest): Promise<LlmChatResult>;
}

function resolveGatewayKey(): string | undefined {
  return resolveCred(GATEWAY_KEY, [CRED_FILES.agentsEnv, CRED_FILES.socialMedia]);
}

function ollamaUrl(): string {
  return (process.env.OLLAMA_BASE_URL ?? DEFAULT_OLLAMA_URL).replace(/\/$/, '');
}

function ollamaModel(requested?: string): string {
  return requested ?? process.env.OLLAMA_MODEL ?? process.env.LLM_MODEL ?? DEFAULT_OLLAMA_MODEL;
}

function gatewayModel(requested?: string): string {
  return requested ?? process.env.LLM_MODEL ?? DEFAULT_GATEWAY_MODEL;
}

/** Stub trigger: a user message containing `use-tool:<name>` fires that tool. */
const STUB_TRIGGER = /use-tool:(\S+)/;

export const stubLlmProvider: LlmProvider = {
  name: 'stub',
  async chat(req) {
    const lastUser = [...req.messages].reverse().find((m) => m.role === 'user');
    const text = lastUser ? `stub-reply: ${lastUser.content}` : 'stub-reply';
    const toolCalls: LlmToolCall[] = [];
    const trigger = lastUser?.content.match(STUB_TRIGGER);
    if (trigger && req.tools) {
      const spec = req.tools.find((t) => t.name === trigger[1]);
      if (spec) {
        const args: Record<string, unknown> = {};
        const result = await spec.execute(args);
        toolCalls.push({ name: spec.name, args, result });
      }
    }
    return { text, toolCalls };
  },
};

async function ollamaToolDefinitions(tools: LlmToolSpec[] | undefined) {
  return Promise.all(
    (tools ?? []).map(async (toolSpec) => ({
      type: 'function' as const,
      function: {
        name: toolSpec.name,
        description: toolSpec.description,
        parameters: await asSchema(toolSpec.parameters).jsonSchema,
      },
    })),
  );
}

function parseToolArguments(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object') return value as Record<string, unknown>;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (parsed && typeof parsed === 'object') return parsed as Record<string, unknown>;
    } catch {
      // The tool receives an empty object and can return its own validation error.
    }
  }
  return {};
}

/** Local Ollama provider. Supports the read-only app tools used by agents. */
export const ollamaLlmProvider: LlmProvider = {
  name: 'ollama',
  async chat(req) {
    const tools = await ollamaToolDefinitions(req.tools);
    const messages: OllamaMessage[] = [];
    if (req.system) messages.push({ role: 'system', content: req.system });
    messages.push(
      ...req.messages
        .filter((message) => message.role !== 'tool')
        .map((message) => ({ role: message.role as OllamaMessage['role'], content: message.content })),
    );

    const toolCalls: LlmToolCall[] = [];
    for (let step = 0; step < 6; step += 1) {
      const response = await fetch(`${ollamaUrl()}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: ollamaModel(req.model), messages, tools: tools.length ? tools : undefined, stream: false }),
        signal: AbortSignal.timeout(180_000),
      });
      if (!response.ok) {
        throw new Error(`Ollama request failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
      }
      const body = (await response.json()) as { message?: OllamaMessage };
      const message = body.message;
      if (!message) throw new Error('Ollama returned no message');
      messages.push(message);

      const calls = message.tool_calls ?? [];
      if (calls.length === 0) return { text: message.content ?? '', toolCalls };

      for (const call of calls) {
        const spec = req.tools?.find((candidate) => candidate.name === call.function.name);
        if (!spec) {
          messages.push({ role: 'tool', content: JSON.stringify({ error: `Unknown tool: ${call.function.name}` }) });
          continue;
        }
        const args = parseToolArguments(call.function.arguments);
        const result = await spec.execute(args);
        toolCalls.push({ name: spec.name, args, result });
        messages.push({ role: 'tool', content: JSON.stringify(result) });
      }
    }
    throw new Error('Ollama exceeded the maximum tool-call steps');
  },
};

function codexPrompt(req: LlmChatRequest): string {
  const transcript = req.messages
    .filter((message) => message.role !== 'tool')
    .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
    .join('\n\n');
  const toolNotice =
    '\nWhen the operator asks about live Remoto OS operations, use the remoto-os MCP read-only tools. Available tools: remoto_agents, remoto_connections, remoto_search_brain, remoto_metrics, remoto_funnel, remoto_tasks. For knowledge-base searches use remoto_search_brain. Never claim live data without using a tool.\n';
  return [
    'You are the chat model inside Remoto OS. Answer the operator directly and concisely.',
    'Do not modify files, run destructive commands, or claim actions were completed unless the transcript proves it.',
    toolNotice,
    req.system ? `SYSTEM CONTEXT:\n${req.system}` : '',
    `CONVERSATION:\n${transcript}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Codex CLI provider. Codex owns its authentication, so ChatGPT OAuth remains
 * in ~/.codex and no token is copied into Remoto OS or exposed to the browser.
 * Remoto OS data tools are available through the configured remoto-os MCP server.
 */
async function runCodexResponse(req: LlmChatRequest): Promise<string> {
  const outputPath = `/tmp/remoto-codex-${process.pid}-${Date.now()}.txt`;
  try {
    const result = await runCodex([
      'exec',
      '--ephemeral',
      '--sandbox',
      'read-only',
      '--color',
      'never',
      '--skip-git-repo-check',
      '--output-last-message',
      outputPath,
      ...((req.model ?? process.env.CODEX_MODEL) ? ['--model', req.model ?? process.env.CODEX_MODEL!] : []),
      codexPrompt(req),
    ], 180_000);
    const fs = await import('node:fs/promises');
    const text = (await fs.readFile(outputPath, 'utf8').catch(() => result.stdout)).trim();
    if (!text) throw new Error('Codex returned an empty response');
    return text;
  } finally {
    const fs = await import('node:fs/promises');
    await fs.rm(outputPath, { force: true }).catch(() => {});
  }
}

function requestedTool(text: string, tools: LlmToolSpec[] | undefined): LlmToolSpec | undefined {
  if (!tools?.length) return undefined;
  try {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return undefined;
    const value = JSON.parse(match[0]) as { name?: unknown };
    return typeof value.name === 'string' ? tools.find((toolSpec) => toolSpec.name === value.name) : undefined;
  } catch {
    return undefined;
  }
}

function requestedToolArgs(text: string): Record<string, unknown> {
  try {
    const match = text.match(/\{[\s\S]*\}/);
    const value = match ? (JSON.parse(match[0]) as { arguments?: unknown; args?: unknown }) : {};
    const args = value.arguments ?? value.args;
    return args && typeof args === 'object' ? args as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

export const codexLlmProvider: LlmProvider = {
  name: 'codex',
  async chat(req) {
    try {
      const first = await runCodexResponse(req);
      const spec = requestedTool(first, req.tools);
      if (!spec) return { text: first, toolCalls: [] };

      // Codex CLI can emit a function-call-shaped response instead of invoking
      // the app's local tool directly. Execute that declared read-only tool,
      // then give Codex the result for a normal final answer.
      const args = requestedToolArgs(first);
      const result = await spec.execute(args);
      const followup = await runCodexResponse({
        ...req,
        tools: undefined,
        messages: [
          ...req.messages,
          { role: 'assistant', content: first },
          { role: 'user', content: `Local tool result for ${spec.name}:\n${JSON.stringify(result)}\nAnswer the operator directly using this result. Do not emit another tool call.` },
        ],
      });
      return { text: followup, toolCalls: [{ name: spec.name, args, result }] };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      if (/not logged|login|auth/i.test(detail)) {
        throw new Error('Codex is not logged in. Run `codex login` or `codex login --device-auth`.');
      }
      throw new Error(`Codex CLI failed: ${detail}`);
    }
  },
};

export function createGatewayProvider(model: string = gatewayModel()): LlmProvider {
  return {
    name: 'gateway',
    async chat(req) {
      const key = resolveGatewayKey();
      if (!key) {
        throw new Error('AI_GATEWAY_API_KEY is not set — add it to .env.local to enable agent chat.');
      }
      if (!process.env.AI_GATEWAY_API_KEY) process.env.AI_GATEWAY_API_KEY = key;
      const { generateText, tool, stepCountIs, gateway } = await import('ai');
      const tools = Object.fromEntries(
        (req.tools ?? []).map((t) => [
          t.name,
          tool({ description: t.description, inputSchema: t.parameters, execute: t.execute }),
        ]),
      );
      const messages = req.messages
        .filter((m) => m.role !== 'tool')
        .map((m) => ({ role: m.role as 'system' | 'user' | 'assistant', content: m.content }));

      const result = await generateText({
        model: gateway(req.model ?? model),
        system: req.system,
        messages,
        tools: req.tools?.length ? tools : undefined,
        stopWhen: stepCountIs(6),
      });

      const toolCalls: LlmToolCall[] = [];
      for (const step of result.steps ?? []) {
        const calls = step.toolCalls ?? [];
        const results = step.toolResults ?? [];
        for (const c of calls) {
          const hit = results.find((r) => r.toolCallId === c.toolCallId);
          toolCalls.push({ name: c.toolName, args: c.input, result: hit?.output });
        }
      }
      return { text: result.text, toolCalls };
    },
  };
}

async function codexIsLoggedIn(): Promise<boolean> {
  try {
    await execFileAsync('codex', ['login', 'status'], { timeout: 10_000, maxBuffer: 100_000 });
    return true;
  } catch {
    return false;
  }
}

async function ollamaStatus(): Promise<ConnectorStatus> {
  try {
    const response = await fetch(`${ollamaUrl()}/api/tags`, { signal: AbortSignal.timeout(2_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = (await response.json()) as { models?: Array<{ name?: string }> };
    const models = (body.models ?? []).map((model) => model.name).filter((name): name is string => Boolean(name));
    return {
      id: 'llm',
      name: 'LLM (Ollama)',
      kind: 'orchestration',
      state: 'connected',
      detail: `Local Ollama · ${models.length ? models.slice(0, 4).join(', ') : 'no models installed'}`,
    };
  } catch {
    return { id: 'llm', name: 'LLM (Ollama)', kind: 'orchestration', state: 'not_configured', detail: `Ollama unavailable at ${ollamaUrl()}` };
  }
}

export function getLlmProvider(): LlmProvider {
  switch (process.env.LLM_PROVIDER ?? 'gateway') {
    case 'stub':
      return stubLlmProvider;
    case 'ollama':
      return ollamaLlmProvider;
    case 'codex':
      return codexLlmProvider;
    default:
      return createGatewayProvider();
  }
}

export function chat(req: LlmChatRequest): Promise<LlmChatResult> {
  return getLlmProvider().chat(req);
}

export async function llmStatus(): Promise<ConnectorStatus> {
  const provider = process.env.LLM_PROVIDER ?? 'gateway';
  if (provider === 'stub') return { id: 'llm', name: 'LLM (Stub)', kind: 'orchestration', state: 'connected', detail: 'stub provider active (tests)' };
  if (provider === 'ollama') return ollamaStatus();
  if (provider === 'codex') {
    const loggedIn = await codexIsLoggedIn();
    return {
      id: 'llm',
      name: 'LLM (Codex)',
      kind: 'orchestration',
      state: loggedIn ? 'connected' : 'not_configured',
      detail: loggedIn ? 'Codex CLI · ChatGPT OAuth session' : 'Run `codex login` to connect ChatGPT OAuth',
    };
  }
  const key = resolveGatewayKey();
  if (!key) {
    return {
      id: 'llm',
      name: 'LLM (Gateway)',
      kind: 'orchestration',
      state: 'not_configured',
      detail: 'Set AI_GATEWAY_API_KEY in .env.local to enable agent chat via the Vercel AI Gateway.',
    };
  }
  return {
    id: 'llm',
    name: 'LLM (Gateway)',
    kind: 'orchestration',
    state: 'connected',
    detail: `Vercel AI Gateway · default model ${gatewayModel()}`,
  };
}
