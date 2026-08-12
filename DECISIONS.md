# Decisions

## 2026-08-12: local-first provider selection

Remoto OS supports Ollama and Codex from the dashboard. Ollama avoids per-token
API charges and is useful for local tool calls. Codex uses the existing local
ChatGPT OAuth session through the Codex CLI and is useful when a stronger hosted
model is preferred. The provider switch persists to `.env.local` and changes
the running process immediately.

Rejected: copying consumer Claude or ChatGPT session tokens into the web app.
That is unsupported, insecure, and couples the app to private token formats.

## 2026-08-12: Codex MCP bridge is read-only

Codex receives a stdio MCP server named `remoto-os`. It exposes operational
reads through the repository layer: agent roster, connector status, G-Brain
search, metrics, funnel journeys, and tasks.

Rejected: exposing arbitrary shell, SQLite, or credential tools to Codex. The
bridge must stay narrow so a future VPN deployment does not turn the operator
console into an unrestricted remote shell.

## 2026-08-12: Stack Technical Dashboard is a skin, not a new shell

The supplied `assets/Stack Technical Dashboard.html` is used as a visual
reference. The existing route structure, sidebar, topbar, agent hierarchy,
Conductor panel, and workflows remain in place. The Stack language is applied
through shared theme CSS: warm dark background, smoked-glass surfaces, soft
hairlines, rounded cards, muted type, and a technical grid.

Rejected: replacing the dashboard with the static HTML. That would remove live
data, routing, agent chat, accessibility behavior, and the existing hierarchy.

## 2026-08-12: repository layer remains the source of truth

Pages and MCP tools read through `lib/db.ts`, schemas, and connector adapters.
No new page or MCP handler may query SQLite directly. This keeps seeded demo
data replaceable by live sources later.

## 2026-08-12: free-first integrations

Start with local systems and free or low-cost protocols. Prefer IMAP, iCal,
local files, Ollama, and existing CLI tools where they are reliable. Add paid
SaaS APIs only when they provide clear operational value and their pricing and
limits have been reviewed.

## 2026-08-12: VPN is a future deployment boundary

The app may later run behind a VPN or trusted reverse proxy. Credentials stay
server-side, write actions remain approval-gated, and the app must not assume
that binding localhost is sufficient authentication.
