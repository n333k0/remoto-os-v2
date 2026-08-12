import { afterEach, describe, expect, test } from 'vitest';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GET, POST } from '@/app/api/llm/provider/route';

const previousProvider = process.env.LLM_PROVIDER;
const previousEnvPath = process.env.FOUNDER_OS_ENV_LOCAL;

afterEach(() => {
  if (previousProvider === undefined) delete process.env.LLM_PROVIDER;
  else process.env.LLM_PROVIDER = previousProvider;
  if (previousEnvPath === undefined) delete process.env.FOUNDER_OS_ENV_LOCAL;
  else process.env.FOUNDER_OS_ENV_LOCAL = previousEnvPath;
});

describe('LLM provider route', () => {
  test('switches between Ollama and Codex and persists the choice', async () => {
    const envPath = join(mkdtempSync(join(tmpdir(), 'remoto-llm-')), '.env.local');
    process.env.FOUNDER_OS_ENV_LOCAL = envPath;
    process.env.LLM_PROVIDER = 'ollama';

    const response = await POST(new Request('http://localhost/api/llm/provider', {
      method: 'POST',
      body: JSON.stringify({ provider: 'codex' }),
      headers: { 'content-type': 'application/json' },
    }));

    expect(response.status).toBe(200);
    expect((await response.json()).provider).toBe('codex');
    expect(process.env.LLM_PROVIDER).toBe('codex');
    expect(readFileSync(envPath, 'utf8')).toContain('LLM_PROVIDER=codex');
  });

  test('rejects unsupported providers', async () => {
    const response = await POST(new Request('http://localhost/api/llm/provider', {
      method: 'POST',
      body: JSON.stringify({ provider: 'expensive-unknown-provider' }),
      headers: { 'content-type': 'application/json' },
    }));
    expect(response.status).toBe(400);
  });

  test('reports the active provider', async () => {
    process.env.LLM_PROVIDER = 'codex';
    const response = await GET();
    expect(response.status).toBe(200);
    expect((await response.json()).provider).toBe('codex');
  });
});
