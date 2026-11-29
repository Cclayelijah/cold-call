# Roadmap and Phased Backlog

Each phase is delivered as coherent vertical slices. A phase is complete only when its acceptance
criteria pass and the post-slice checklist in `AGENTS.md` is done. Current progress is tracked in
`docs/IMPLEMENTATION_STATUS.md`.

## Phase 1 — Foundation

Backlog:

1. Repository structure, tooling (lint, typecheck, format), environment validation, logger,
   correlation IDs, Sentry wiring, security headers/CSP, health check.
2. Design system (tokens from PRD palette, light/dark/system), shadcn/ui primitives, data table.
3. Supabase project configuration, migrations, seed data, generated types.
4. Identity: signup with legal acceptance, email verification, login/logout, forgot/reset password,
   email and password change, Google/Microsoft OAuth (env-flagged), TOTP MFA with recovery codes,
   sessions/devices with revocation, profile + avatar, preferences, data export, account deletion
   with ownership checks, onboarding wizard.
5. Organizations: create, switch, settings, MFA policy, archive/restore.
6. Members and invitations: invite (email via Resend / console adapter), accept, revoke, resend,
   suspend, remove, leave, transfer ownership.
7. Roles and permissions: registry, default roles, custom roles, permission matrix, multi-role
   assignment, anti-escalation, last-owner protection.
8. Teams.
9. Projects: CRUD, archive, settings, role gates (ANY/ALL) with access preview.
10. App shell: org/project switchers, command palette, permission-aware search, realtime
    notifications, user menu, permission-filtered navigation, keyboard shortcuts.
11. Audit log (append-only) and viewer.
12. Tests: Vitest unit, pgTAP authorization suite, Playwright E2E, GitHub Actions CI.

Acceptance criteria:

- A user can register, verify email, accept terms, complete onboarding, and land in their first
  organization and project.
- A user can belong to multiple organizations, switch between them, and see only that tenant's data.
- Invitations: create, resend (new token, old token invalid), revoke, expire, accept only by the
  invited email; acceptance creates an active membership with the invited roles.
- Custom roles with arbitrary permission sets can be created, edited, assigned (multiple per member).
- Users cannot grant permissions they lack, edit locked roles, or manage more-privileged members.
- The final owner cannot be removed, demoted, suspended, or delete their account.
- Gated projects: ANY and ALL behave per `docs/AUTHORIZATION.md`; gated projects are invisible via
  URL (404), project lists, search and realtime to users who fail the gate; owners/admins bypass.
- Role changes take effect on the next request without re-login.
- With "Require MFA for privileged access", privileged operations fail on AAL1 sessions.
- Sessions can be listed and revoked; MFA recovery codes work once each.
- Data export returns the user's personal data; account deletion removes the auth user.
- pgTAP authorization suite, Vitest, Playwright, lint and typecheck pass locally and in CI.

## Phase 2 — Core CRM

Backlog: companies (+ locations, hierarchy), contacts, contact methods with normalization,
contact–company links, project associations and leads (configurable statuses, BANT, assignment,
round-robin), activities timeline, notes, attachments (private storage + signed URLs), tags, custom
fields, record-level access (own/team/project/org scopes), global search expansion, saved views
(private/team/org), enterprise data table features (filters, column visibility, bulk actions, CSV
export with formula-injection protection), import wizard (CSV/XLSX/JSON, mapping, preview,
dedupe, chunked resumable Trigger.dev jobs, reports, rollback), form/webhook intake endpoints
(API keys, signatures, bot protection, idempotency, rate limiting, replay), scoped API keys,
OpenAPI docs.

Acceptance criteria:

- Duplicate detection uses normalized phone/email and never treats shared business lines as unique
  individuals; merges are reversible-audited.
- Contact timelines exclude activities from projects the viewer cannot access.
- Re-importing the same file creates no duplicate records or assignments.
- Intake endpoint rejects bad signatures, replays idempotently and logs every event.
- Exports and search enforce permissions and project gates (tested).

## Phase 3 — Calling Center

Backlog: `TelephonyProvider` abstraction (Twilio Voice + simulated dev provider), phone numbers and
verified caller IDs, short-lived access tokens, softphone (mute, hold, DTMF, devices, diagnostics,
persistent controls), outbound/inbound, routing, business hours, voicemail, transfers, call
records (attempts / sessions / legs / events), idempotent status webhooks, costs, conditional
recording + authorized playback, continuous dialing sessions with atomic queue claiming and
expiring reservations, dispositions (default + custom) mapped to lead status/tasks/retry policies,
scripts and offers with versions, compliance engine (suppression, DNC screening integration,
consent, calling windows, jurisdiction policies, frequency limits, kill switches, spending limits),
call history.

Acceptance criteria:

- Every outbound call is authorized server-side immediately before dialing; missing compliance data
  fails closed.
- Concurrency tests prove two representatives cannot claim the same queue item.
- Duplicate and out-of-order webhooks leave consistent state.
- A Do Not Call disposition suppresses and cancels queued calls immediately.
- One representative can never have two simultaneous prospect calls.
- Recording/transcription is disabled unless disclosure/consent requirements are configured.
- Production dialing requires a documented jurisdiction-specific legal review flag.

## Phase 4 — Sales management

Backlog: pipelines and stages, opportunities (Kanban + table, items, contacts, stage history),
weighted forecasting, campaigns (versions, cloning, A/B), customer conversion (idempotent), customer
statuses, tasks (recurring, reminders), appointments and calendar views, Google/Microsoft calendar
sync, product/service catalog and prices, project goals, core analytics with documented formulas.

Acceptance criteria: stage transitions recorded immutably; closed-won → customer conversion is
idempotent; analytics never count projected deals as collected revenue; metric formulas documented.

## Phase 5 — AI prospecting and automation

Backlog: `AiProvider` and `ProspectSourceProvider` abstractions, ICP builder, source-backed
prospecting jobs with review queue, confidence scores and source URLs, prospecting budgets and
credit tracking, lead scoring, call summaries/transcription (when permitted), AI drafting with
human review, AI usage/cost tracking, automation engine (triggers, conditions, actions, retries,
backoff, idempotency, DLQ, versioning, loop protection, dry run), outreach sequences, communications
hub (email/SMS with consent), Gmail/Microsoft mail integration.

Acceptance criteria: AI never fabricates contact facts (unverified fields labeled); AI tools are
restricted to authorized records; automation loops are prevented; sequences stop on opt-out.

## Phase 6 — Business operations

Backlog: finance (transactions, revenue, expenses, categories, vendors, budgets), quotes and
approval, invoices, Stripe payments/refunds with idempotent reconciliation, commissions (plans,
tiers, lifecycle, reversals), customer support tickets with SLAs, social media management.

Acceptance criteria: duplicate payment/refund events are ignored; commissions reverse on refunds;
invoice, payment and recognized revenue are tracked separately.

## Phase 7 — Enterprise SaaS

Backlog: platform administration boundary, plans/trials/seats/entitlements, usage metering and
spending limits, subscription billing, organization suspension, feature flags, SAML SSO, SCIM,
advanced reporting, break-glass support access, system health dashboards.

Acceptance criteria: platform admins have no implicit tenant data access; support access is
time-limited and audited; usage limits are enforced server-side.
