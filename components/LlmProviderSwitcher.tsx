'use client';

import { useEffect, useState } from 'react';

type Provider = 'ollama' | 'codex';

type ProviderResponse = {
  provider: Provider;
  status?: { state?: string; detail?: string };
};

export function LlmProviderSwitcher() {
  const [provider, setProvider] = useState<Provider>('ollama');
  const [state, setState] = useState('checking');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/llm/provider')
      .then((response) => response.json() as Promise<ProviderResponse>)
      .then((body) => {
        setProvider(body.provider);
        setState(body.status?.state ?? 'unknown');
      })
      .catch(() => setState('error'));
  }, []);

  async function change(next: Provider) {
    setSaving(true);
    try {
      const response = await fetch('/api/llm/provider', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: next }),
      });
      if (!response.ok) throw new Error('provider switch failed');
      const body = (await response.json()) as ProviderResponse;
      setProvider(body.provider);
      setState(body.status?.state ?? 'unknown');
    } catch {
      setState('error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <label
      className="flex h-[30px] items-center gap-2 rounded-sm-t border border-os-border bg-os-surface px-2.5 font-mono text-[10px] text-os-muted"
      title="Choose the model provider for agent and Conductor chat"
    >
      <span className={`h-1.5 w-1.5 rounded-full ${state === 'connected' ? 'bg-os-ok' : 'bg-os-warn'}`} />
      <span className="hidden lg:inline">AI</span>
      <select
        aria-label="AI provider"
        value={provider}
        disabled={saving}
        onChange={(event) => change(event.target.value as Provider)}
        className="cursor-pointer bg-transparent text-[10px] uppercase tracking-[0.08em] text-os-text outline-none"
      >
        <option value="ollama">Ollama</option>
        <option value="codex">Codex</option>
      </select>
    </label>
  );
}
