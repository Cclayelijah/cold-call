# Testing

No automated test may place real calls, send real marketing communications, or charge real
customers. All seed and fixture data is fictional (`*.test` email domains, `555-01xx` style numbers).

## Layers

| Layer                                   | Tool                   | Location                             | Command                             |
| --------------------------------------- | ---------------------- | ------------------------------------ | ----------------------------------- |
| Unit (domain rules, schemas, utilities) | Vitest                 | `tests/unit/**/*.test.ts`            | `npm test`                          |
| Database / authorization                | pgTAP via Supabase CLI | `supabase/tests/database/*.test.sql` | `npm run test:db`                   |
| End-to-end                              | Playwright             | `tests/e2e/*.spec.ts`                | `npm run test:e2e`                  |
| Static                                  | ESLint, `tsc --noEmit` | —                                    | `npm run lint`, `npm run typecheck` |

Run everything: `npm run check` (lint + typecheck + unit) and the DB/E2E commands with the local
Supabase stack running (`npm run db:start`).

## Database tests

Each suite runs inside one transaction and rolls back, so suites are independent and leave no data
behind. Every suite starts with `begin;` followed by `\ir _helpers.psql`, which creates the `tests`
schema inside that transaction (the `_helpers.psql` name keeps `pg_prove` from running it as a suite).

Helpers:

- `tests.create_user(key, confirmed)` inserts an auth user `<key>@pgtap.test` (the signup trigger
  creates the profile); `tests.user_id(key)` looks it up.
- `tests.authenticate_as(key, aal)` sets `role authenticated` and `request.jwt.claims` the way
  PostgREST does, so `auth.uid()`, `auth.jwt()` and RLS behave as in production;
  `tests.authenticate_as_anon()` does the same for `anon`, and `reset role` returns to the runner.
- `tests.create_org(owner, slug, members)` creates an organization through `create_organization` and
  adds members with system roles; `tests.grant_role` adds a role directly.
- `tests.org_id`, `role_id`, `member_id`, `project_id`, `team_id` resolve fixtures regardless of RLS.
- `tests.set(name, value)` / `tests.get(name)` carry values such as invitation tokens between
  statements.

Last-owner checks are deferred constraint triggers; suites that exercise them run
`set constraints all immediate` so violations surface inside `throws_ok`.

Phase 1 suites:

| File                               | Covers                                                                                                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `010-tenancy.test.sql`             | Org creation seeds roles/owner; cross-tenant reads/writes rejected; composite FKs reject cross-org IDs; org switching visibility                                          |
| `020-roles.test.sql`               | Custom roles, multi-role assignment, anti-escalation, locked roles, immediate effect of role changes                                                                      |
| `030-members-invitations.test.sql` | Invitations (email binding, expiry, revoke, regenerate, reuse), suspend/remove, last-owner protection, transfer ownership                                                 |
| `040-project-gates.test.sql`       | ANY/ALL gates, ungated projects, admin bypass with permission, gates never grant permissions, lockout protection, search non-discoverability, gate changes during session |
| `050-security.test.sql`            | Audit immutability, MFA policy for privileged permissions, no direct DML, function grants, recovery codes, notifications isolation                                        |

## End-to-end

Playwright runs against the local Supabase stack. Locally it starts `next dev` on `E2E_PORT`
(default 3100); in CI it builds and runs `next start`. Next.js allows one dev server per project, so
if one is already running use `E2E_PORT=<its port> npm run test:e2e`.

- `tests/e2e/support/supabase.ts` creates users and organizations through the same RPCs the app
  uses, with fictional `@e2e.test` addresses. It refuses to run against a non-local Supabase URL.
- `tests/e2e/support/mailpit.ts` reads Supabase Auth emails from Mailpit
  (`http://127.0.0.1:55324/api/v1`) and returns the `/auth/confirm` path, which tests open on their
  own base URL.
- `tests/e2e/support/totp.ts` computes RFC 6238 codes for MFA flows.
- The test server always uses `EMAIL_PROVIDER=console`, so invitation emails are never delivered.

| Spec                   | Covers                                                                                                                                                                                                                                               |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth.spec.ts`         | Sign-up, email confirmation, onboarding, sign-out and sign-in; unconfirmed accounts blocked; generic wrong-password error; return to `next` after sign-in; password reset by email; cross-site sign-out rejected                                     |
| `organization.spec.ts` | Invitation link bound to the invited email; acceptance; 404 for admin pages and other tenants; custom role in the permission matrix granting access immediately; suspension revoking access; project gates hiding projects until the gate is removed |
| `mfa.spec.ts`          | TOTP enrollment with recovery codes, MFA challenge at sign-in, wrong code rejected, recovery code resetting MFA                                                                                                                                      |

Search non-discoverability of gated projects is covered at the database layer (`040-project-gates`).

End-to-end runs leave their users and organizations in the local database; `npm run db:reset`
clears them.

## CI

`.github/workflows/ci.yml` has two jobs:

- **quality:** format check, lint, typecheck, unit tests, `npm audit --audit-level=high`.
- **database-and-e2e:** start the local Supabase stack, `supabase db lint`, pgTAP, check that
  `database.types.ts` matches the schema, write a local-only `.env.local`, then Playwright
  (Chromium). The Playwright report and traces are uploaded when the job fails.

## Planned (later phases)

Concurrency tests for queue claiming (parallel transactions with `pg_background`/multiple
connections from Vitest), webhook replay/out-of-order suites, simulated telephony adapter
scenarios, load tests (k6) against staging.
