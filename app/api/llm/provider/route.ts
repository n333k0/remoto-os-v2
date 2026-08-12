import { llmStatus } from '@/lib/connectors/llm';
import { readEnvLocal, upsertEnvLocal } from '@/lib/creds';

export const dynamic = 'force-dynamic';

const PROVIDERS = ['ollama', 'codex'] as const;
type SelectableProvider = (typeof PROVIDERS)[number];

function activeProvider(): SelectableProvider {
  const value = process.env.LLM_PROVIDER ?? readEnvLocal().LLM_PROVIDER;
  return value === 'codex' ? 'codex' : 'ollama';
}

export async function GET() {
  const provider = activeProvider();
  const status = await llmStatus();
  return Response.json({ provider, status });
}

export async function POST(request: Request) {
  let body: { provider?: unknown };
  try {
    body = (await request.json()) as { provider?: unknown };
  } catch {
    return Response.json({ error: 'invalid JSON' }, { status: 400 });
  }

  if (!PROVIDERS.includes(body.provider as SelectableProvider)) {
    return Response.json({ error: 'provider must be ollama or codex' }, { status: 400 });
  }

  const provider = body.provider as SelectableProvider;
  // Persist for the next boot and update this server process immediately.
  upsertEnvLocal({ LLM_PROVIDER: provider });
  process.env.LLM_PROVIDER = provider;
  const status = await llmStatus();
  return Response.json({ provider, status });
}
