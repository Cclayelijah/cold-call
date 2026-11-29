# Architecture Decision Records

Format: context, decision, consequences. Newest last. Superseded decisions are marked, not deleted.

## ADR-001: Modular monolith on Next.js + Supabase

- **Context:** The PRD spans CRM, telephony, AI, finance and social modules. A small team needs fast
  iteration with strong boundaries.
- **Decision:** One Next.js application with per-domain modules (`src/modules/<name>`) split into
  domain / application / persistence / ui layers. Background work runs in isolated workers
  (Trigger.dev) from Phase 2. No microservices.
- **Consequences:** Single deployable; boundaries enforced by convention, lint rules and review.
  Modules can be extracted later if load or team structure requires it.

## ADR-002: Authorization evaluated live in Postgres, not from JWT claims

- **Context:** PRD §37 forbids authorizing with user-editable metadata and relying solely on cached
  JWT role claims. Role revocations must take effect immediately.
- **Decision:** RLS policies and RPCs call `authz.*` predicates that read membership and role tables
  at statement time. The only JWT claims used are `sub` (user ID) and `aal` (set by Supabase Auth).
- **Consequences:** Small per-query cost, mitigated by indexes on `(user_id, organization_id)`,
  `(member_id)`, `(role_id)` and `STABLE` functions wrapped in `(select ...)` in policies.

## ADR-003: Composite foreign keys for tenant isolation

- **Context:** Single-column FKs allow a row in org A to reference a row in org B if an attacker
  supplies valid IDs from both.
- **Decision:** Parents declare `unique (id, organization_id)`; children reference
  `(parent_id, organization_id)`.
- **Consequences:** Slightly wider indexes; cross-tenant references are impossible at the
  constraint level.

## ADR-004: Multi-record writes via SECURITY DEFINER RPCs; no direct DML grants

- **Context:** Many operations touch several tables (org creation seeds roles; invitations assign
  roles) and need escalation checks that RLS `WITH CHECK` cannot express cleanly.
- **Decision:** Revoke `insert/update/delete` on tenant tables from `anon`/`authenticated`. Writes go
  through `public` RPCs that are `SECURITY DEFINER`, `search_path = ''`, perform explicit checks via
  `authz.*`, write audit rows in the same transaction, and are granted only to `authenticated`.
  Column-level `update` grants are used for trivial self-owned edits (profile fields, notification
  read state).
- **Consequences:** All business rules for writes live in SQL and are covered by pgTAP. Server
  actions stay thin.

## ADR-005: URL-scoped tenancy

- **Context:** Users belong to several organizations and often keep multiple tabs open.
- **Decision:** Routes are `/o/{orgSlug}/...`; the active project is part of the URL. A cookie only
  remembers the last organization for redirects.
- **Consequences:** No server-side "current org" state to desynchronize; links are shareable and
  authorization is re-evaluated for every request.

## ADR-006: Trigger.dev deferred to Phase 2

- **Context:** Phase 1 has no long-running work; invitation emails are sent inline with errors
  surfaced to the user.
- **Decision:** Introduce Trigger.dev with the import pipeline in Phase 2, together with the
  `outbox_events` relay.
- **Consequences:** No unused infrastructure in Phase 1. Invitation email sending is synchronous;
  failures are reported and the invitation link can be copied manually.

## ADR-007: npm as package manager

- **Context:** npm is installed; pnpm is not.
- **Decision:** Use npm with a committed `package-lock.json`.
- **Consequences:** CI uses `npm ci`.

## ADR-008: Supabase environments — local Docker for tests, hosted project for staging

- **Context:** Tests must never touch shared data. A hosted project (`bstxbpcszrmruaoihshk`) exists in
  a separate Supabase account not reachable from the development tooling.
- **Decision:** All automated tests run against the local Supabase CLI stack (and in CI). Migrations
  are applied to the hosted project with `supabase db push` only after explicit approval.
- **Consequences:** The hosted project's Auth settings (site URL, redirect URLs, SMTP, OAuth,
  email templates) must be configured in its dashboard; see `docs/DEPLOYMENT.md`.

## ADR-009: Cache Components disabled in Phase 1

- **Context:** Next.js 16 Cache Components require all uncached data access to be wrapped in
  Suspense boundaries. Nearly every Phase 1 route is per-user and per-tenant.
- **Decision:** Leave `cacheComponents` off; all authenticated routes render dynamically. Public
  marketing/legal pages are static.
- **Consequences:** Simpler correctness story (no risk of caching tenant data). Revisit when public
  pages or shared reference data would benefit.

## ADR-010: MFA recovery via hashed single-use recovery codes

- **Context:** Supabase Auth supports TOTP but not recovery codes.
- **Decision:** Generate 10 high-entropy codes after enrollment (AAL2 required), store SHA-256
  hashes scoped by user ID, show plaintext once. Redeeming a code (on an AAL1 session after password
  login) marks it used and deletes the user's TOTP factors through the Auth admin API, then forces
  re-enrollment. Every step is audited.
- **Consequences:** Requires the server-only secret key. Organizations requiring MFA will force
  re-enrollment before privileged operations succeed.

## ADR-011: TypeScript version

- **Context:** The PRD requires strict TypeScript. TypeScript 7 (native compiler) is current, but the
  Next.js build pipeline and some tooling still depend on the TypeScript JavaScript API.
- **Decision:** Use the TypeScript version installed by `create-next-app` for the Next.js toolchain
  and run `tsc --noEmit` in strict mode with `noUncheckedIndexedAccess`. Upgrade when the Next.js
  toolchain officially supports the native compiler.
- **Consequences:** Recorded here so the upgrade is deliberate.

## ADR-012: Invitation links are bound to the invited email and shown once to the inviter

- **Context:** Email delivery can fail (and the development adapter never sends).
- **Decision:** Tokens are 32 random bytes, stored as SHA-256 hashes, valid 7 days. The inviter sees
  the link once after creation or regeneration. Acceptance requires a signed-in user whose verified
  email matches the invitation email.
- **Consequences:** Leaked links are useless to other accounts. Regenerating invalidates the
  previous token.

## ADR-013: Local Supabase stack on the 553xx port range

- **Context:** The development machine already runs other Postgres and Supabase containers on the
  CLI defaults (543xx), and port 3000 is used by another application.
- **Decision:** `supabase/config.toml` uses 55320–55329 (API 55321, database 55322, Studio 55323,
  Mailpit 55324). Playwright starts its own server on `E2E_PORT` (default 3100) and rebuilds
  confirmation links on that origin, so tests do not depend on the configured site URL.
- **Consequences:** Commands and docs reference the 553xx ports. Next.js allows one `next dev` per
  project, so when a dev server is already running, run `E2E_PORT=<its port> npm run test:e2e`.

## ADR-014: Sentry receives errors and traces, not personal data

- **Context:** CRM data is personal data, and URLs can carry secrets (auth `token_hash`/`code`
  query parameters, invitation tokens in the path).
- **Decision:** Sentry is initialized only when a DSN is set. `dataCollection` disables user info,
  cookies, bodies and query parameters, and allows only `user-agent` and `x-request-id` headers.
  `beforeSend`, `beforeSendTransaction` and `beforeBreadcrumb` replace `/invite/<token>` with
  `/invite/[token]`. Server logs use the same redaction rules (`src/lib/logger.ts`).
- **Consequences:** Debugging relies on request ids and stack traces rather than user identity.
  Any new route carrying a secret in its path must be added to the scrubber.

## ADR-015: In-app notification preferences enforced in the database; email preferences hidden

- **Context:** Phase 1 sends no notification emails. Showing email toggles that do nothing would
  be misleading.
- **Decision:** `private.notify` skips in-app notifications whose category (`invitations`,
  `membership`) the recipient has turned off. Security notices are always delivered. Email
  preferences are stored in the same JSON document but not exposed until notification emails ship.
- **Consequences:** Preferences apply to every code path that notifies, including future RPCs, and
  are covered by pgTAP.
