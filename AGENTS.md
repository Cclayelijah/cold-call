<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md

Guidance for anyone (human or AI) changing this repository. Read `docs/ARCHITECTURE.md` and
`docs/AUTHORIZATION.md` before touching data access.

## Non-negotiables

- The database is the authority for authorization. Every new tenant table: `organization_id`,
  RLS enabled, composite same-tenant FKs, no direct DML grants unless justified, pgTAP coverage.
- Never authorize with `user_metadata`, `app_metadata` or other JWT custom claims. Use `authz.*`.
- `SECURITY DEFINER` functions: `set search_path = ''`, fully qualified names, explicit
  `auth.uid()` checks, `revoke execute ... from public, anon`, grant to `authenticated` only when
  needed.
- Never import `src/lib/supabase/admin.ts` or anything `server-only` from client components.
  Never expose secret keys to the browser.
- Inaccessible resources return 404, not 403. Do not leak names/counts of restricted projects.
- No fake functionality: no placeholder buttons that look functional, no fabricated metrics, no
  invented prospect data. Unbuilt navigation stays hidden (`implemented: false` in the nav registry).
- Integrations go through `src/integrations/*` interfaces with a labeled development adapter.
- No automated test may call real phone numbers, send real outreach, or charge real cards.
- Never run destructive commands or push migrations against hosted Supabase without explicit approval.
- Do not silently drop PRD requirements; record scope changes in `docs/DECISIONS.md` and
  `docs/ROADMAP.md`.

## Code conventions

- TypeScript strict; no `any` (use `unknown` + Zod). Exhaustive `switch` over unions with a `never`
  check in `default`.
- Imports at top of file; no inline imports.
- Module layout: `src/modules/<module>/{domain,application,persistence,ui}`. Domain code is pure.
- Server actions: validate with Zod → resolve context → fast-fail permission check → call
  persistence (RPC) → return `ActionResult`. Map database errors with `toAppError`.
- Money: integer minor units + ISO currency.
- Comments only for constraints the code cannot express.

## Database workflow

```bash
npx supabase migration new <name>   # new file in supabase/migrations
npm run db:reset                    # replay all migrations + seed locally
npm run test:db                     # pgTAP
npm run db:types                    # regenerate TS types
```

Never edit a migration that has been applied to a shared environment; add a new one.

## After every slice

1. `npm run lint` and `npm run typecheck`
2. `npm test`, `npm run test:db`, and relevant `npm run test:e2e`
3. Security/authorization review of the diff (RLS, grants, escalation, discoverability)
4. Migrations replay cleanly (`npm run db:reset`)
5. Update docs (`IMPLEMENTATION_STATUS.md`, `CHANGELOG.md`, any affected spec)
6. Report unresolved issues explicitly

## Development rules (PRD §44)

Implement one coherent vertical slice at a time. Verify current framework/provider docs before
relying on APIs (Next.js 16 uses `proxy.ts`, async `params`/`cookies()`; Supabase SSR uses
`getAll`/`setAll` cookies and `auth.getClaims()`). Do not introduce unnecessary abstractions or
rewrite working modules without justification. Do not bypass security controls to fix bugs.
