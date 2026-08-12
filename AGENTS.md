# REMOTO OS agent instructions

Read `CURRENT.md`, `CONTEXT_MAP.md`, and `DECISIONS.md` before changing code.
Read `CLAUDE.md` for the full architecture and project history.

## What this repo is

Remoto OS is a local-first operator console for Neeko. It combines agents,
communications, CRM and revenue signals, social operations, knowledge, tasks,
and connector health in one Next.js app on port 4100.

## Non-negotiables

- Never commit or copy secrets. Credentials belong in `.env.local` or the
  machine credential files read by `lib/creds.ts`.
- Never push or modify a remote or the `main` branch unless the user explicitly
  asks for it. The user explicitly authorized the `remoto-os-v2` GitHub repo.
- Do not kill an existing dev server on port 4100 or 4101 without confirming it
  is this session's process.
- Keep `/org` markup and hierarchy stable. Restyle through shared CSS unless a
  requested feature truly needs markup changes.
- No em or en dashes in new user-facing writing.
- Use the repository layer for data. Pages and routes must not query SQLite.
- Add Zod validation for data crossing DB or API boundaries.

## Development loop

```bash
npm run dev
npm test
npm run typecheck
npm run seed
```

Write a failing test first for behavior changes. Keep tests isolated with
`FOUNDER_OS_DB=:memory:` or a temporary database. Run the relevant test, then
run the full suite and typecheck before handoff.

## Continuity rule

After meaningful changes, update `CURRENT.md`. Record why important choices
were made in `DECISIONS.md`. Put file locations and deeper references in
`CONTEXT_MAP.md`. Chat history is not a substitute for these files.

## Future deployment

Keep the app suitable for VPN or private-host deployment: bind and expose only
through a trusted reverse proxy, keep secrets server-side, avoid browser access
to local credentials, and do not assume localhost is public.
