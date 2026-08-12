# Current state

Updated: 2026-08-12

## What is true now

- Remoto OS is a Next.js 14 operator console running on port 4100.
- The default UI now uses the Stack Technical Dashboard visual language:
  warm smoked-glass surfaces, soft borders, rounded cards, muted typography,
  and an 80px technical grid. Routes and information hierarchy are unchanged.
- Agent chat can use `ollama` or `codex`, selected from the AI switcher in the
  top bar. The current `.env.local` selection is Codex.
- Codex uses the existing ChatGPT OAuth login through the local Codex CLI.
- Ollama is available locally with `qwen2.5-coder:7b` and other installed
  models.
- Codex has a read-only `remoto-os` MCP server configured globally. It exposes
  agents, connector health, G-Brain search, metrics, funnel data, and tasks.
- Agent conversations persist in SQLite by design. Old test messages remain
  until chat clearing is implemented.
- The repository has 100 test files and the latest full run passed 879 tests.
  Typecheck and production build pass.
- Work is committed locally on branch `remoto-os-v2`. GitHub publication is
  pending because the active `gh` login is `n333k0`, while the requested owner
  `Bennettxai` is a different account.

## Current live connector reality

Connected locally: Codex or Ollama depending on the switcher, WhatsApp,
Wispr Flow, and parts of the local stack. Many external connectors are honest
`not_configured`, including Gmail, Calendar, Slack, Attio, payments, Notion,
social APIs, and ad APIs. G-Brain uses its local fallback when the CLI is not
available.

## Next actions

1. Add a clear-chat action for agent conversations, preserving agent identity.
2. Add Codex MCP tool execution approval policy that stays read-only by default.
3. Connect the highest-value free or low-cost sources: Gmail IMAP and Calendar,
   then Slack, Attio, and Stripe only after reviewing their free tiers.
4. Add a connector setup checklist and health details to the dashboard.
5. Add authentication and VPN-aware deployment configuration before remote use.
6. Keep write actions approval-gated. Start with drafts, never silent sends.
