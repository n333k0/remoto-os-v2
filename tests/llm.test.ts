import { afterEach, describe, expect, test, vi } from 'vitest';
import { z } from 'zod';
import { chat, getLlmProvider, llmStatus } from '@/lib/connectors/llm';

const KEY = 'AI_GATEWAY_API_KEY';
const prevKey = process.env[KEY];
const prevProvider = process.env.LLM_PROVIDER;
const prevModel = process.env.LLM_MODEL;
const prevOllamaUrl = process.env.OLLAMA_BASE_URL;

afterEach(() => {
  if (prevKey === undefined) delete process.env[KEY];
  else process.env[KEY] = prevKey;
  if (prevProvider === undefined) delete process.env.LLM_PROVIDER;
  else process.env.LLM_PROVIDER = prevProvider;
  if (prevModel === undefined) delete process.env.LLM_MODEL;
  else process.env.LLM_MODEL = prevModel;
  if (prevOllamaUrl === undefined) delete process.env.OLLAMA_BASE_URL;
  else process.env.OLLAMA_BASE_URL = prevOllamaUrl;
  vi.restoreAllMocks();
});

describe('llmStatus — honest connector state', () => {
  test('not_configured when no gateway key is present', async () => {
    delete process.env[KEY];
    const status = await llmStatus();
    expect(status.state).toBe('not_configured');
    expect(status.kind).toBe('orchestration');
    expect(status.id).toBe('llm');
  });

  test('connected when the gateway key is present', async () => {
    process.env[KEY] = 'test-gateway-key';
    const status = await llmStatus();
    expect(status.state).toBe('connected');
    expect(status.detail.length).toBeGreaterThan(0);
  });
});

describe('local providers', () => {
  test('selects the Ollama provider and reports its installed models', async () => {
    process.env.LLM_PROVIDER = 'ollama';
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ models: [{ name: 'qwen2.5-coder:7b' }] }), { status: 200 }),
    );
    expect(getLlmProvider().name).toBe('ollama');
    const status = await llmStatus();
    expect(status.state).toBe('connected');
    expect(status.detail).toContain('qwen2.5-coder:7b');
  });

  test('sends chat to Ollama without an API key', async () => {
    process.env.LLM_PROVIDER = 'ollama';
    process.env.LLM_MODEL = 'qwen2.5-coder:7b';
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ message: { role: 'assistant', content: 'local reply' } }), { status: 200 }),
    );
    const result = await chat({ messages: [{ role: 'user', content: 'hello' }] });
    expect(result.text).toBe('local reply');
    expect(result.toolCalls).toEqual([]);
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://127.0.0.1:11434/api/chat',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  test('selects the Codex CLI provider', () => {
    process.env.LLM_PROVIDER = 'codex';
    expect(getLlmProvider().name).toBe('codex');
  });
});

describe('stub provider chat — deterministic, no network', () => {
  test('echoes the last user message and makes no network call', async () => {
    process.env.LLM_PROVIDER = 'stub';
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const res = await chat({ messages: [{ role: 'user', content: 'hello there' }] });
    expect(res.text).toContain('hello there');
    expect(res.toolCalls).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('executes a tool when the prompt carries the trigger token', async () => {
    process.env.LLM_PROVIDER = 'stub';
    let calledWith: unknown = 'NOT_CALLED';
    const res = await chat({
      messages: [{ role: 'user', content: 'use-tool:lookup find the thing' }],
      tools: [
        {
          name: 'lookup',
          description: 'look something up',
          parameters: z.object({}),
          execute: async (args) => {
            calledWith = args;
            return { ok: true, value: 42 };
          },
        },
      ],
    });
    expect(calledWith).not.toBe('NOT_CALLED');
    expect(res.toolCalls.map((c) => c.name)).toContain('lookup');
    expect(res.toolCalls[0].result).toEqual({ ok: true, value: 42 });
  });
});
