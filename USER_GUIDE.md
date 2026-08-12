# Remoto OS user guide

Remoto OS is Neeko's local-first operations console. It brings agent work,
communications, revenue, social activity, client journeys, knowledge, and
connector health into one place.

Start it with:

```bash
cd /Users/mymac/Developer/FounderOS-DEMO
npm run dev
```

Open `http://localhost:4100`.

## Daily operator workflow

1. Open **Home** for the pulse row, current alerts, recent runs, and priorities.
2. Open the **AI** selector in the top bar and choose Ollama for local use or
   Codex for the ChatGPT OAuth-backed provider.
3. Open **Agents** and choose the specialist closest to the question.
4. Ask a specific question, such as `What needs my attention in sales today?`.
5. Use an explicit target from the Conductor with `@sales-agent`,
   `@data-agent`, or another agent id.
6. Check **Connections** before trusting a live answer. `connected` is honest;
   `not_configured` means the source still needs setup.
7. Use **Tasks**, **Roadmap**, and **Workflows** to turn answers into follow-up
   work. Write actions are not silently performed.

## Provider scenarios

### Fast hosted chat

Choose **Codex** in the top bar. It uses the local Codex CLI login. Run
`codex login` if the status is not connected. Codex can use the read-only
Remoto MCP bridge for operational context.

### Free local chat

Choose **Ollama**. It runs on the Mac without an API key or per-message bill.
The current local model is `qwen2.5-coder:7b`. Smaller models can be faster,
while larger models can reason better but use more memory and time.

### Hosted API fallback

The gateway provider remains available for a metered hosted model when a valid
`AI_GATEWAY_API_KEY` is present. Use it deliberately, not as the default.

## Agent scenarios

### Sales

Use **Sales Agent** for priorities and process. Use **Attio CRM** for CRM
questions once Attio is configured. Ask:

```text
What deals are stale, what is the next action, and what is blocked?
```

### Knowledge

Use **Data Agent** or **G-Brain** for notes and stored decisions:

```text
Search the brain for our current offer and summarize the unresolved decisions.
```

### Communications

Use **Comms Agent**, **Gmail Worker**, **Slack Worker**, or **WhatsApp Worker**
to triage. Start read-only. Draft replies before enabling any send flow.

### Finance

Use **Payments Pulse** or **Processor Confirm** for configured processors.
Do not treat seeded numbers as live numbers. Confirm the Connections status.

### Conductor

The Conductor is the router. Ask broad questions there, or target a specialist:

```text
@sales-agent What should I focus on today?
@data-agent What systems are connected right now?
```

## Connections

The **Connections** page has two useful sections:

- **Your connected tools**: live connector state.
- **Browse by category**: setup options and key forms.

Credentials are stored in the gitignored `.env.local` file. Never commit them,
put them in screenshots, or paste them into chat.

## Attio CRM and free-first planning

Attio is not required to use Remoto OS. It has offered a free tier, but plan
limits and API access can change. Review current pricing before depending on
it. Start with the local database, IMAP, iCal, WhatsApp, Wispr, G-Brain, and
Ollama. Add Attio when its free tier is enough for the required CRM workflow.

## What is currently missing

- Clear-chat controls for old agent test messages.
- Full Codex live tool execution inside every agent conversation. The MCP
  bridge is working for Codex sessions; the app path still needs a deliberate
  tool approval and result protocol.
- Gmail and Calendar setup for the actual inboxes.
- Slack bot setup and channel permissions.
- Attio API configuration and a verified live pipeline mapping.
- Stripe and other payment processor credentials.
- Notion, Zernio, Beehiiv, ManyChat, Meta Ads, and other optional sources.
- Authentication, user accounts, audit logs, and VPN or reverse-proxy setup.
- Approval UI for sending messages, publishing posts, changing CRM records,
  and any financial action.
- Background scheduling that is safe, observable, and restartable.

## Safe operating rule

Treat seeded data as demo context and connector data as live only when the
Connections page says it is connected. Ask agents to read and draft first.
Require an explicit approval before any future write action.
