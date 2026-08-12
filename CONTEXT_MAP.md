# Context map

Use this as the navigation map after reading `CURRENT.md`.

## Product and shell

- `app/layout.tsx`: root shell, metadata, sidebar, topbar, Conductor dock.
- `components/Sidebar.tsx`: primary navigation and live system count.
- `components/Topbar.tsx`: breadcrumb, theme switcher, AI provider switcher.
- `components/LlmProviderSwitcher.tsx`: dashboard control for Ollama or Codex.
- `app/globals.css`: theme tokens, shared motion, Stack reference skin.
- `tailwind.config.ts`: `os.*` tokens mirrored from CSS variables.

## Agent runtime and chat

- `lib/agents/runtime.ts`: runtime agent contract.
- `lib/agents/real.ts`: real agent registry and read-only tools.
- `lib/agents/chat.ts`: agent conversation persistence and prompts.
- `lib/agents/conductor.ts`: Conductor routing and explicit `@agent` targeting.
- `lib/connectors/llm.ts`: gateway, Ollama, Codex CLI, and stub providers.
- `app/api/agents/[id]/chat/route.ts`: agent and Conductor chat endpoint.
- `app/api/llm/provider/route.ts`: persist and report provider selection.
- `components/AgentChat.tsx`: per-agent chat UI.
- `components/ConductorPanel.tsx`: global Conductor panel.

## Codex integration

- `scripts/remoto-mcp.ts`: read-only JSON-RPC MCP server over stdio.
- `tests/remoto-mcp.test.ts`: MCP protocol and tool coverage.
- Codex global config contains the `remoto-os` server pointing to this repo.
- MCP tools are intentionally read-only. Do not add sends, writes, publishes,
  or payments without an explicit approval design.

## Data and repositories

- `lib/data.ts`: process-level DB singleton and seed-on-first-touch.
- `lib/db.ts`: SQLite repositories. Add repo methods here, not in pages.
- `lib/schemas.ts`: Zod schemas for DB and API boundaries.
- `lib/seed.ts`: seeded demo content and test fixtures.
- `data/founder-os.db`: local runtime database. Do not treat it as source code.

## Connectors and operations

- `lib/connectors/index.ts`: connector status registry.
- `lib/connectors/email.ts`: IMAP inboxes and SMTP reply support.
- `lib/connectors/gcal.ts`: calendar status and iCal handling.
- `lib/connectors/slack.ts`: Slack read and message support.
- `lib/connectors/attio.ts`: Attio CRM status and reads.
- `lib/connectors/payments.ts`: Stripe and processor registry.
- `lib/connectors/notion.ts`: Notion status and client.
- `lib/connectors/gbrain.ts`: G-Brain CLI and local fallback.
- `lib/creds.ts`: safe runtime credential resolution and `.env.local` writes.
- `app/integrations/page.tsx`: connection marketplace and API key forms.

## Main views

- `app/page.tsx`: operator home console.
- `app/agents/page.tsx`: roster and per-agent chat.
- `app/org/page.tsx`: hierarchy board. Preserve its structure.
- `app/comms/page.tsx`: unified communications feed.
- `app/social/page.tsx`: social growth and DM views.
- `app/funnel/page.tsx`: client journey funnel.
- `app/brain/page.tsx`: G-Brain knowledge interface.
- `app/finances/page.tsx`: financial overview.
- `app/integrations/page.tsx`: connector marketplace and health.

## Documentation and references

- `USER_GUIDE.md`: operator scenarios and workflows.
- `DECISIONS.md`: architectural and product decisions.
- `assets/Stack Technical Dashboard.html`: visual reference only. It is not
  runtime UI and should not be copied into the app as a separate page.
- `README.md`: public project overview and setup.
- `CLAUDE.md`: detailed historical architecture and conventions.
