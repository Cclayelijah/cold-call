# Database Schema

PostgreSQL (Supabase). Migrations live in `supabase/migrations/` and are the source of truth; this
document explains intent. Generated TypeScript types: `src/lib/supabase/database.types.ts`
(`npm run db:types`).

## 1. Conventions

- Primary keys: `uuid` with `default gen_random_uuid()` (composite keys for pure join tables).
- Timestamps: `timestamptz`, `default now()` (UTC). `updated_at` maintained by
  `private.set_updated_at()` trigger.
- Tenant-owned tables carry `organization_id uuid not null`. Project-scoped tables also carry
  `project_id`.
- **Same-tenant composite foreign keys.** Parent tables declare `unique (id, organization_id)`.
  Children reference `(parent_id, organization_id)`. A row can therefore never link records from
  two organizations, even if an attacker supplies valid IDs from both.
- Enumerations are `text` with `check` constraints (easier to evolve than Postgres enums).
- Monetary values (Phase 4+): `bigint` minor units + `char(3)` currency.
- Soft deletion only where justified (archival of projects/organizations; membership `removed`
  status preserves history). Everything else is hard-deleted with audit records retained.
- Schemas: `public` (exposed tables + RPCs), `authz` (authorization predicates, not exposed),
  `private` (internal helpers/triggers, not exposed).

## 2. Phase 1 tables [built]

### Identity

**profiles** — one row per `auth.users` row (created by trigger on signup).
`id uuid pk → auth.users on delete cascade`, `email text`, `display_name text`, `avatar_path text`,
`time_zone text default 'UTC'`, `locale text default 'en'`, `notification_preferences jsonb`,
`onboarding_completed_at timestamptz`, `created_at`, `updated_at`.
Email is synchronized from `auth.users` by trigger (never user-editable here).

**legal_acceptances** — `id`, `user_id → auth.users cascade`, `document ('terms'|'privacy')`,
`version text`, `accepted_at`. Unique `(user_id, document, version)`.

**mfa_recovery_codes** — `id`, `user_id → auth.users cascade`, `code_hash text`, `created_at`,
`used_at`. Hashes only (SHA-256 of user-scoped high-entropy codes). Never selectable by clients.

**account_deletion_requests** — `id`, `user_id` (no FK; retained after deletion), `status`,
`requested_at`, `completed_at`. Not accessible to clients.

### Tenancy

**organizations** — `id`, `name (1–100 chars)`, `slug unique (^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$)`,
`status ('active'|'archived')`, `require_mfa_for_privileged boolean`, `created_by`, `created_at`,
`updated_at`, `archived_at`.

**organization_members** — `id`, `organization_id → organizations cascade`,
`user_id → auth.users cascade`, `status ('active'|'suspended'|'removed')`, `invited_by`,
`joined_at`, `created_at`, `updated_at`. Unique `(organization_id, user_id)`,
unique `(id, organization_id)`.

**organization_invitations** — `id`, `organization_id`, `email (lowercase)`, `token_hash unique`,
`status ('pending'|'accepted'|'revoked'|'expired')`, `invited_by`, `expires_at`, `accepted_at`,
`accepted_by`, `revoked_at`, `created_at`, `updated_at`. Partial unique index on
`(organization_id, email) where status = 'pending'`. The plaintext token is returned once by the
RPC and never stored.

**organization_invitation_roles** — `(organization_id, invitation_id, role_id)`; composite FKs to
invitations and roles.

**teams** — `id`, `organization_id`, `name`, `description`; unique `(organization_id, lower(name))`.

**team_members** — `(organization_id, team_id, member_id)`; composite FKs.

### Authorization

**permissions** — global registry: `key text pk`, `category`, `description`, `is_privileged`,
`sort_order`. Seeded by migration; read-only.

**roles** — `id`, `organization_id`, `key text null` (system key, unique per org),
`name`, `description`, `is_system`, `is_locked`; unique `(organization_id, lower(name))`,
unique `(id, organization_id)`.

**role_permissions** — `(organization_id, role_id, permission_key)`; pk `(role_id, permission_key)`.

**member_roles** — `(organization_id, member_id, role_id, assigned_by, assigned_at)`;
pk `(member_id, role_id)`; composite FKs to members and roles.

### Projects

**projects** — `id`, `organization_id`, `name`, `slug (unique per org)`, `description`,
`status ('active'|'archived')`, `gate_mode ('any'|'all') default 'any'`, `created_by`,
`created_at`, `updated_at`, `archived_at`. Unique `(id, organization_id)`.

**project_settings** — `project_id pk`, `organization_id`, `time_zone`, `default_currency char(3)`.

**project_role_gates** — `(organization_id, project_id, role_id)`; pk `(project_id, role_id)`.

`project_goals` is deferred to Phase 4 (it depends on campaigns and metrics).

### Audit and notifications

**audit_logs** — `id`, `organization_id null` (null = personal account event), `actor_user_id`,
`action`, `target_type`, `target_id`, `metadata jsonb`, `request_id`, `created_at`.
No foreign keys (rows outlive the referenced records). A trigger rejects `UPDATE` and `DELETE`.

**notifications** — `id`, `user_id → auth.users cascade`, `organization_id null → organizations
cascade`, `type`, `title`, `body`, `link_path`, `read_at`, `created_at`. In the
`supabase_realtime` publication.

### Storage

Bucket `avatars` (private, 2 MB, image MIME types). Object path `{user_id}/{file}`. Owners can
write their folder; users who share an active organization can read.

### Phase 1 RPCs (public schema, `SECURITY DEFINER`, granted to `authenticated`)

| RPC                                                                                                  | Purpose                                                                               |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `create_organization(name, slug)`                                                                    | Org + system roles + owner membership + audit                                         |
| `update_organization(org, name, require_mfa)` / `set_organization_status(org, status)`               | Settings, archive/restore                                                             |
| `my_org_context(org)`                                                                                | Caller's member ID, effective permissions (MFA-filtered), role IDs, admin/owner flags |
| `create_invitation(org, email, role_ids)` → `(invitation_id, token)`                                 | Invite with escalation check                                                          |
| `regenerate_invitation(invitation)` / `revoke_invitation(invitation)`                                | Resend / revoke                                                                       |
| `get_invitation_by_token(token)` / `accept_invitation(token)`                                        | Invitee flow                                                                          |
| `set_member_roles(member, role_ids)` / `set_member_status(member, status)` / `remove_member(member)` | Member admin                                                                          |
| `leave_organization(org)` / `transfer_ownership(org, member)`                                        | Self-service / owner handoff                                                          |
| `create_role` / `update_role` / `delete_role`                                                        | Custom roles                                                                          |
| `create_team` / `update_team` / `delete_team` / `set_team_members`                                   | Teams                                                                                 |
| `create_project` / `update_project` / `set_project_status` / `delete_project`                        | Projects                                                                              |
| `set_project_gates(project, mode, role_ids)` / `project_access_preview(project)`                     | Role gates                                                                            |
| `search_org(org, query, limit)`                                                                      | Permission-aware search (`SECURITY INVOKER`)                                          |
| `list_my_sessions()` / `revoke_my_session(session_id)`                                               | Session and device management                                                         |
| `accept_legal_documents(terms_version, privacy_version)` / `complete_onboarding()`                   | Account lifecycle                                                                     |
| `replace_recovery_codes(hashes)`                                                                     | Requires AAL2                                                                         |
| `record_user_event(action, metadata)`                                                                | Whitelisted personal audit events                                                     |
| `account_deletion_blockers()`                                                                        | Organizations where the caller is the sole owner                                      |

## 3. Target model by phase [planned]

Tables below follow the same conventions (composite tenant FKs, RLS, audit). Names follow PRD §35.

| Phase           | Tables                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2 Core CRM      | companies, company_locations, contacts, contact_companies, contact_methods (normalized E.164 phone / lowercase email, `is_shared_business_line`), project_contacts, leads (project-scoped; status separate from dispositions), lead_status_definitions, lead_assignments, tags, tag_assignments, custom_field_definitions, custom_field_values, activities, notes, attachments, saved_views, import_jobs, import_rows, forms, form_submissions, webhook_endpoints, webhook_events, api_keys, attribution_events, outbox_events |
| 3 Calling       | phone_numbers, calling_policies, call_dispositions, call_lists, call_list_items (claim token + `reserved_until`), call_sessions, calls (attempts), call_legs (provider legs, unique provider SID), call_events (unique provider event ID), call_recordings, call_transcripts, scripts, script_versions, offers, offer_versions, communication_consents, suppression_entries, suppression_screening_events, compliance_policies, usage_records                                                                                  |
| 4 Sales         | pipelines, pipeline_stages, opportunities, opportunity_contacts, opportunity_items, opportunity_stage_history, campaigns, campaign_versions, customers, customer_status_history, tasks, appointments, products, prices, project_goals, comments, documents                                                                                                                                                                                                                                                                     |
| 5 AI/automation | prospecting_jobs, prospect_sources, prospect_candidates, ai_usage (via usage_records), automation_workflows, automation_workflow_versions, automation_runs, automation_run_steps, sequences, sequence_steps, sequence_enrollments, communication_threads, messages, message_templates                                                                                                                                                                                                                                          |
| 6 Operations    | quotes, quote_items, invoices, invoice_items, payments (unique provider payment ID), refunds, transactions, expense_categories, vendors, budgets, commission_plans, commissions, commission_events, social_accounts, social_posts, social_post_metrics, support_tickets, integrations, integration_credentials (encrypted with Supabase Vault)                                                                                                                                                                                 |
| 7 Enterprise    | platform_admins, support_access_grants, plans, subscriptions, entitlements, feature_flags, organization_usage_limits, sso_connections, scim_tokens                                                                                                                                                                                                                                                                                                                                                                             |

Key invariants planned for later phases:

- Lead status, call disposition, opportunity stage and customer status are separate columns/tables.
- `calls` (attempts) → `call_legs` (provider legs) → `call_events` (provider callbacks, unique on
  provider event ID) to make webhook processing idempotent and order-tolerant.
- Queue claiming uses `update ... where status = 'pending' ... for update skip locked` with
  expiring reservations.
- Historical calls reference immutable `script_versions` / `offer_versions` / `campaign_versions`.
- Prices on quote/invoice items are copied at creation time.
- Payments, refunds and commission events are unique on provider/event identifiers.
