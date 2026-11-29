# Architecture

Cold Call Complex (CCC) is a multi-tenant SaaS application built as a **modular monolith** on
Next.js (App Router) and Supabase (PostgreSQL, Auth, Storage, Realtime). Background work will run
in isolated Trigger.dev workers from Phase 2 onward.

Status markers used in this document: **[built]** exists in the repository today; **[planned]**
is a target design for a later phase (see `docs/ROADMAP.md`).

## 1. System context

```mermaid
flowchart LR
  browser[Browser: React client components] -->|HTTPS| next[Next.js app on Vercel]
  next -->|"user JWT (RLS enforced)"| supa[(Supabase Postgres)]
  next -->|"secret key (narrow admin ops)"| supaAuth[Supabase Auth Admin API]
  browser -->|"Realtime websocket (RLS enforced)"| realtime[Supabase Realtime]
  realtime --- supa
  next --> resend[Resend email]
  next -.->|planned| twilio[Twilio Voice]
  next -.->|planned| trigger[Trigger.dev workers]
  next -.->|planned| openai[OpenAI]
  next -.->|planned| stripe[Stripe]
  next --> sentry[Sentry]
```

## 2. Runtime layers

| Layer        | Location                                              | Responsibility                                                                                                                                                      |
| ------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Presentation | `src/app/**`, `src/components/**`, `src/modules/*/ui` | Routes, layouts, React components. No direct business rules.                                                                                                        |
| Application  | `src/modules/*/application`                           | Server actions and use cases. Validate input (Zod), resolve tenant context, check permissions, call persistence, write audit events, map errors.                    |
| Domain       | `src/modules/*/domain`                                | Pure TypeScript types and rules (gate evaluation, escalation rules, slug rules). No I/O; unit tested.                                                               |
| Persistence  | `src/modules/*/persistence`                           | Supabase table queries and read models. Application code calls the generated, typed RPCs directly because each RPC is already a transactional, authorized use case. |
| Integration  | `src/integrations/*`                                  | Provider interfaces with a live adapter and a clearly labeled development adapter.                                                                                  |
| Database     | `supabase/migrations`                                 | Schema, constraints, RLS policies, `authz` functions, transactional RPCs. The final authority on authorization.                                                     |

Rules:

- Modules import other modules only through their `application` or `domain` exports, never their
  `persistence` internals.
- Client components never import `persistence` or anything marked `server-only`.
- Every write path goes through a server action or route handler that (1) validates with Zod,
  (2) authenticates the user, (3) relies on an RPC or RLS-checked statement executed with the
  **user's** JWT. The application-layer permission check is a fast-fail and UX aid; the database
  check is authoritative.

## 3. Modules (bounded contexts)

| Module                          | Phase              | Responsibility                                                                                                        |
| ------------------------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `identity`                      | 1 [built]          | Auth flows, profiles, preferences, MFA and recovery codes, sessions, legal acceptance, data export, account deletion. |
| `organizations`                 | 1 [built]          | Organizations, memberships, invitations, teams, onboarding.                                                           |
| `authorization`                 | 1 [built]          | Permission registry, roles, role assignment, anti-escalation rules, org context resolution.                           |
| `projects`                      | 1 [built]          | Projects, settings, role gates.                                                                                       |
| `audit`                         | 1 [built]          | Append-only audit log and viewer.                                                                                     |
| `notifications`                 | 1 [built]          | Persistent + realtime in-app notifications.                                                                           |
| `search`                        | 1 [built, partial] | Permission-aware global search (projects, members, teams in Phase 1).                                                 |
| `crm`                           | 2 [planned]        | Companies, contacts, contact methods, leads, activities, notes, tags, custom fields.                                  |
| `imports` / `intake`            | 2 [planned]        | Import wizard, background import jobs, form/webhook intake.                                                           |
| `calling`                       | 3 [planned]        | Telephony provider, softphone, sessions, queues, dispositions, call records.                                          |
| `compliance`                    | 3 [planned]        | Suppression, consent, calling windows, eligibility checks.                                                            |
| `sales`                         | 4 [planned]        | Pipelines, opportunities, campaigns, offers, scripts, customers, tasks, appointments.                                 |
| `ai`, `automation`, `sequences` | 5 [planned]        | AI provider, prospecting, workflow engine, outreach sequences.                                                        |
| `finance`, `social`, `support`  | 6 [planned]        | Finance, commissions, social media, support tickets.                                                                  |
| `platform`                      | 7 [planned]        | Platform administration, plans, entitlements, usage metering.                                                         |

## 4. Repository layout

```
src/
  app/
    (public)/            landing, terms, privacy
    (auth)/              login, signup, verify-email, forgot-password, reset-password, mfa, accept-terms
    auth/                callback + confirm + signout route handlers
    (app)/               authenticated area (onboarding, account, invitations, invite/[token], orgs, o/[orgSlug]/...)
    api/                 health check, org-scoped search
  modules/<module>/{domain,application,persistence,ui}
                         shell/ui holds the app shell (sidebar, switchers, command palette, user menu)
  components/ui/         shadcn/ui primitives
  components/data-table/ TanStack Table wrapper with URL pagination
  integrations/email/    EmailProvider + Resend adapter + console development adapter
  lib/                   env, supabase clients, logger, errors, request context
  proxy.ts               session refresh, auth/MFA redirects, CSP nonce, request IDs
supabase/
  config.toml  migrations/  seed.sql  tests/database/ (pgTAP)
tests/
  unit/ (Vitest)  e2e/ (Playwright)
```

## 5. Tenancy model

- **Organization** is the tenant boundary. Every tenant-owned table carries `organization_id`.
- **Project** belongs to exactly one organization and scopes campaign-level data (Phase 3+).
- Tenancy is **URL-scoped**: `/o/{orgSlug}/...` and `/o/{orgSlug}/projects/{projectSlug}/...`.
  This allows different organizations in different browser tabs. The last-used organization is
  remembered in a non-authoritative cookie used only to choose a redirect target.
- The tenant is resolved on every request from the URL slug **through RLS** (an org a user cannot
  see resolves to 404). Nothing about tenancy is read from JWT custom claims or user metadata.
- Same-tenant integrity is enforced with composite foreign keys: parents expose
  `unique (id, organization_id)` and children reference `(parent_id, organization_id)`.

## 6. Authorization architecture

Summary (full detail in `docs/AUTHORIZATION.md`):

```mermaid
flowchart TD
  action[Server action / route handler] --> zod[Zod validation]
  zod --> ctx["requireOrgContext(orgSlug)"]
  ctx --> appCheck{"App-layer permission check (fast fail)"}
  appCheck -->|denied| err[Typed error / 404]
  appCheck -->|ok| rpc["RPC or query with user JWT"]
  rpc --> rls{"RLS + authz.* functions (authoritative)"}
  rls -->|denied| err
  rls -->|ok| audit[Audit log row in same transaction]
```

- Permissions are evaluated **live** in Postgres (`authz.has_permission`) against membership and
  role tables, so revocations take effect on the next statement, not at token refresh.
- Multi-record writes are `SECURITY DEFINER` RPCs in `public` with explicit authorization checks,
  `search_path = ''`, `EXECUTE` revoked from `public`/`anon` and granted to `authenticated`.
- Helper predicates live in the non-exposed `authz` schema.
- The Supabase **secret key** is used only in `src/lib/supabase/admin.ts` (`server-only`) for
  operations the Auth admin API requires: MFA recovery (factor reset) and account deletion.

## 7. Request lifecycle

1. `proxy.ts` assigns `x-request-id`, generates a CSP nonce, refreshes the Supabase session
   cookie, redirects unauthenticated users away from protected routes, and redirects sessions that
   have a verified TOTP factor but are at AAL1 to `/mfa`.
2. Server components resolve context via cached (`React.cache`) helpers: `getCurrentUser()`,
   `requireOrgContext(orgSlug)`, `requireProjectContext(orgSlug, projectSlug)`.
3. Mutations run as server actions returning `ActionResult<T>` (`{ ok: true, data }` or
   `{ ok: false, error: { code, message, fieldErrors } }`). Database errors raised by RPCs as
   `CCC_*` codes are mapped to typed `AppError`s.
4. All authenticated pages are dynamically rendered; no tenant or user data is placed in shared
   caches.

## 8. Data access patterns

- Reads: Supabase PostgREST queries with the user JWT; RLS filters rows. Lists are always
  paginated server-side (`range`) with explicit `limit` caps.
- Writes: RPCs for anything touching more than one row or requiring authorization beyond simple
  ownership; direct `update` only on columns explicitly granted (for example own profile fields).
- Realtime: `notifications` is in the `supabase_realtime` publication; RLS restricts delivery to
  the recipient and to organizations where the recipient is still an active member.
- Storage: private buckets only; access through RLS policies on `storage.objects` and short-lived
  signed URLs.

## 9. Background processing [planned, Phase 2]

Trigger.dev tasks will handle imports, exports, prospecting, webhook processing, automation runs
and sequences. Design constraints already adopted:

- Inbound webhooks persist the raw event (`webhook_events`) and enqueue processing; processing is
  idempotent on provider event IDs.
- Domain writes that must notify other modules write to an `outbox_events` table inside the same
  transaction; a worker relays them.
- Background jobs execute with an explicit actor and re-check permissions; they never run as an
  unscoped superuser over tenant data.

## 10. Integration abstractions

Each external provider sits behind an interface in `src/integrations/<capability>/`:

| Capability | Interface                | Live adapter                   | Development adapter                        | Phase     |
| ---------- | ------------------------ | ------------------------------ | ------------------------------------------ | --------- |
| Email      | `EmailProvider`          | Resend                         | `ConsoleEmailProvider` (logs; never sends) | 1 [built] |
| Telephony  | `TelephonyProvider`      | Twilio Voice                   | Simulated provider (no real calls)         | 3         |
| AI         | `AiProvider`             | OpenAI                         | Deterministic fixture provider             | 5         |
| Enrichment | `ProspectSourceProvider` | Licensed providers             | Fixture provider                           | 5         |
| Payments   | `PaymentProvider`        | Stripe (test mode in non-prod) | Stripe test mode                           | 6         |
| Social     | `SocialPublisher`        | Official APIs / Metricool      | Dry-run publisher                          | 6         |

Adapter selection is driven by validated environment variables (`src/lib/env.ts`). Development
adapters are labeled in the UI wherever their output is visible.

## 11. Observability

- Structured JSON logging (`src/lib/logger.ts`) with key-based redaction (passwords, tokens,
  secrets, cookies, authorization headers, API keys).
- `x-request-id` correlation ID on every request; included in logs and audit rows where available.
- Sentry (`@sentry/nextjs`) initializes only when `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` is set.
- `GET /api/health` reports application and database reachability.

## 12. Environments

| Environment          | Database                                      | Purpose                                                |
| -------------------- | --------------------------------------------- | ------------------------------------------------------ |
| Local                | Supabase CLI in Docker (`npx supabase start`) | Development, pgTAP, Playwright, CI                     |
| Staging / remote dev | Hosted project `bstxbpcszrmruaoihshk`         | Shared testing; migrations via `supabase db push`      |
| Production           | Separate hosted project (not yet created)     | Requires explicit authorization to provision or modify |

See `docs/DEPLOYMENT.md`.
