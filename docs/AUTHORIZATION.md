# Authorization

This document is the specification for who can do what in Cold Call Complex. The database
implementation lives in `supabase/migrations/*_authz*.sql`; the TypeScript mirror (used for UI
decisions and fast-fail checks only) lives in `src/modules/authorization/domain`.

**The database is authoritative.** Application checks may deny early but must never be the only
check that allows an operation.

## 1. Principles

1. **Tenant isolation first.** Every tenant-owned row has `organization_id`; RLS denies by default.
2. **Live evaluation.** Permissions are computed from `organization_members`, `member_roles` and
   `role_permissions` at statement time. JWT custom claims and `user_metadata` are never used for
   authorization. Role and membership changes take effect on the next request.
3. **Least privilege.** New members receive only the `member` role unless the inviter chooses
   otherwise (within their own authority).
4. **No escalation.** Nobody can grant, edit or remove authority they do not themselves hold.
5. **Non-discoverability.** Resources a user cannot access are indistinguishable from resources
   that do not exist (RLS hides rows; the app returns 404).
6. **Defense in depth.** Application layer + RLS + `SECURITY DEFINER` RPC checks + constraints.

## 2. Principals

| Principal              | Source                                                 | Notes                                                                                                 |
| ---------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Authenticated user     | Supabase Auth session (`auth.uid()`)                   | AAL (`aal1`/`aal2`) read from the verified JWT `aal` claim (set by Supabase Auth, not user-editable). |
| Organization member    | `organization_members` row with `status = 'active'`    | `suspended` and `removed` members have no access.                                                     |
| Platform administrator | [planned, Phase 7] separate `platform_admins` boundary | No implicit access to tenant data; support access is time-limited and audited.                        |
| API key                | [planned, Phase 2] scoped organization API keys        | Scopes map to permission keys.                                                                        |

## 3. Permission registry

Stored in `public.permissions` (global, read-only to clients). `privileged` permissions require
AAL2 when the organization enables **Require MFA for privileged access**.

| Key                   | Category         | Privileged | Description                                                           |
| --------------------- | ---------------- | ---------- | --------------------------------------------------------------------- |
| organization.manage   | organization     | yes        | Edit organization settings, security policy, archive the organization |
| members.view          | members          | no         | View the member directory                                             |
| members.invite        | members          | yes        | Invite members and manage pending invitations                         |
| members.remove        | members          | yes        | Suspend, reactivate and remove members                                |
| roles.manage          | roles            | yes        | Create/edit/delete roles and assign roles to members                  |
| teams.manage          | teams            | no         | Create/edit/delete teams and manage team membership                   |
| projects.create       | projects         | no         | Create projects                                                       |
| projects.view         | projects         | no         | View projects (subject to role gates)                                 |
| projects.update       | projects         | no         | Edit project details and settings                                     |
| projects.delete       | projects         | yes        | Archive and delete projects                                           |
| projects.gates.manage | projects         | yes        | Configure project role gates                                          |
| contacts.view         | crm              | no         | View contacts and companies                                           |
| contacts.create       | crm              | no         | Create contacts and companies                                         |
| contacts.update       | crm              | no         | Edit contacts and companies                                           |
| contacts.delete       | crm              | no         | Delete or archive contacts and companies                              |
| contacts.import       | crm              | no         | Import contacts and companies                                         |
| contacts.export       | crm              | yes        | Export contacts and companies                                         |
| campaigns.manage      | sales_engagement | no         | Manage campaigns, offers and scripts                                  |
| calls.make            | calling          | no         | Place and receive calls                                               |
| calls.view            | calling          | no         | View call history                                                     |
| calls.recordings.view | calling          | yes        | Play call recordings                                                  |
| calls.monitor         | calling          | yes        | Monitor live calls                                                    |
| deals.view            | sales            | no         | View opportunities and pipelines                                      |
| deals.manage          | sales            | no         | Create and update opportunities                                       |
| finance.view          | finance          | no         | View financial records                                                |
| finance.manage        | finance          | yes        | Manage financial records                                              |
| social.manage         | marketing        | no         | Manage social media accounts and posts                                |
| integrations.manage   | administration   | yes        | Manage integrations, API keys and webhooks                            |
| analytics.view        | analytics        | no         | View dashboards and reports                                           |
| automations.manage    | automation       | no         | Manage automation workflows                                           |
| audit.view            | administration   | yes        | View audit logs                                                       |

Permissions for modules not yet built exist in the registry so roles can be designed up front;
they gate nothing until their module ships.

## 4. Default roles

Seeded for every organization by `create_organization`. System roles cannot be deleted or renamed.
`owner` and `administrator` are **locked** (their permission sets cannot be edited).

| Role key        | Name                            | Permissions                                                                                                                                                                                                                                           |
| --------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| owner           | Owner                           | All permissions. Only owners may assign/remove the Owner role or remove an owner.                                                                                                                                                                     |
| administrator   | Administrator                   | All permissions.                                                                                                                                                                                                                                      |
| manager         | Manager                         | members.view, members.invite, teams.manage, projects.create, projects.view, projects.update, contacts.*, campaigns.manage, calls.make, calls.view, calls.recordings.view, calls.monitor, deals.view, deals.manage, analytics.view, automations.manage |
| sales_rep       | Sales representative            | members.view, projects.view, contacts.view, contacts.create, contacts.update, calls.make, calls.view, deals.view, deals.manage                                                                                                                        |
| marketing       | Marketing specialist            | members.view, projects.view, contacts.view, contacts.create, contacts.update, contacts.import, campaigns.manage, social.manage, analytics.view, automations.manage                                                                                    |
| finance_manager | Finance manager                 | members.view, projects.view, deals.view, finance.view, finance.manage, analytics.view                                                                                                                                                                 |
| support_rep     | Customer support representative | members.view, projects.view, contacts.view, contacts.update, calls.make, calls.view                                                                                                                                                                   |
| analyst         | Read-only analyst               | members.view, projects.view, contacts.view, calls.view, deals.view, finance.view, analytics.view                                                                                                                                                      |
| member          | Member                          | members.view, projects.view                                                                                                                                                                                                                           |

Organizations may create unlimited custom roles. A member may hold multiple roles; their effective
permission set is the union.

## 5. Core predicates (`authz` schema)

All are `SECURITY DEFINER`, `STABLE`, `search_path = ''`, executable by `authenticated` only, and
live in the non-exposed `authz` schema (not callable through the REST API).

| Function                                       | Meaning                                                                                |
| ---------------------------------------------- | -------------------------------------------------------------------------------------- |
| `authz.active_member_id(org)`                  | The caller's active membership ID in `org`, or null                                    |
| `authz.is_active_member(org)`                  | Caller is an active member of `org`                                                    |
| `authz.effective_permissions(org, user)`       | Union of permission keys from the user's roles (ignores MFA)                           |
| `authz.has_permission(org, key)`               | Caller is active member, holds `key`, and satisfies the MFA policy for privileged keys |
| `authz.is_org_admin(org)`                      | Caller holds the `owner` or `administrator` system role                                |
| `authz.is_org_owner(org)`                      | Caller holds the `owner` system role                                                   |
| `authz.project_gates_satisfied(project, user)` | Role-gate evaluation only (ANY/ALL)                                                    |
| `authz.can_access_project(project, key)`       | Full project check (below)                                                             |
| `authz.shares_active_org(user)`                | Caller and `user` are both active members of at least one org                          |

### MFA policy

If `organizations.require_mfa_for_privileged = true` and the permission is privileged,
`has_permission` additionally requires `auth.jwt() ->> 'aal' = 'aal2'`. A privileged user on an
AAL1 session can still see the organization but cannot perform privileged operations; the UI
prompts them to enroll or verify MFA.

## 6. Project access algorithm

```mermaid
flowchart TD
  req[Request for project resource] --> member{Active org member?}
  member -->|no| deny[Deny: row invisible / 404]
  member -->|yes| perm{Has operation permission?}
  perm -->|no| deny
  perm -->|yes| admin{Owner or Administrator?}
  admin -->|yes| allow[Allow]
  admin -->|no| gates{Project has role gates?}
  gates -->|none| allow
  gates -->|mode ANY| anyCheck{Holds at least one gate role?}
  gates -->|mode ALL| allCheck{Holds every gate role?}
  anyCheck -->|yes| allow
  anyCheck -->|no| deny
  allCheck -->|yes| allow
  allCheck -->|no| deny
```

- Gate mode is stored on `projects.gate_mode` (`any` default, or `all`).
- Gates are rows in `project_role_gates (project_id, role_id)`; zero rows means ungated.
- **Gates never grant permissions.** A user who satisfies a gate but lacks `projects.view` is denied.
- Owners/administrators bypass gates but still need the operation permission (they hold all
  permissions by default, but the MFA policy still applies to privileged operations).
- Archived projects remain visible to those who pass the check (read-only in the UI).
- Lockout protection: a non-admin editing gates must still satisfy the resulting gates.

## 7. Anti-escalation rules

Let `P(x)` be the effective permission set of principal or role `x`, and `A` the actor.

| Operation                                | Required permission | Additional rule                                                                                                                   |
| ---------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Create role with permissions `S`         | roles.manage        | `S ⊆ P(A)`                                                                                                                        |
| Edit role `R` from `S_old` to `S_new`    | roles.manage        | `R` not locked; `S_old ∪ S_new ⊆ P(A)`                                                                                            |
| Delete role `R`                          | roles.manage        | `R` not a system role; `P(R) ⊆ P(A)`                                                                                              |
| Set roles of member `M`                  | roles.manage        | every added or removed role `R` has `P(R) ⊆ P(A)`; `P(M) ⊆ P(A)` unless `A` is owner; adding/removing Owner requires `A` is owner |
| Invite with roles `Rs`                   | members.invite      | `P(r) ⊆ P(A)` for all `r ∈ Rs`; Owner role requires `A` is owner. Rechecked against the inviter at acceptance.                    |
| Suspend / reactivate / remove member `M` | members.remove      | `M ≠ A`; `P(M) ⊆ P(A)`; removing an owner requires `A` is owner                                                                   |
| Transfer ownership                       | (owner only)        | Target must be an active member                                                                                                   |
| Change org security policy               | organization.manage | —                                                                                                                                 |

### Last owner protection

A deferred constraint trigger on `member_roles` and `organization_members` rejects any transaction
that leaves an active organization without at least one active member holding the `owner` role
(`CCC_LAST_OWNER`). Account deletion pre-checks this and asks the user to transfer ownership first.

## 8. Table-level policy summary (Phase 1)

| Table                                          | Select                                                                                                                                                                         | Insert / Update / Delete                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| profiles                                       | self, or users sharing an active org                                                                                                                                           | update own whitelisted columns                     |
| organizations                                  | active members                                                                                                                                                                 | RPC only                                           |
| organization_members                           | active members of the org                                                                                                                                                      | RPC only                                           |
| organization_invitations                       | members with members.invite; invitee via `get_invitation_by_token` RPC                                                                                                         | RPC only                                           |
| roles, role_permissions, member_roles          | active members of the org                                                                                                                                                      | RPC only                                           |
| permissions                                    | authenticated                                                                                                                                                                  | none                                               |
| teams, team_members                            | active members of the org                                                                                                                                                      | RPC only                                           |
| projects, project_settings, project_role_gates | `can_access_project(project, 'projects.view')`                                                                                                                                 | RPC only                                           |
| audit_logs                                     | org rows: `has_permission(org, 'audit.view')`, plus project access for project-scoped rows (so `project.deleted` is logged at organization level); personal rows: actor = self | RPC/trigger only; UPDATE/DELETE blocked by trigger |
| notifications                                  | recipient = self and (no org, or active member of org)                                                                                                                         | update `read_at` on own rows                       |
| legal_acceptances, mfa_recovery_codes          | own rows (recovery code hashes are never selectable)                                                                                                                           | RPC / server only                                  |

Direct `insert`/`update`/`delete` privileges are revoked from `anon` and `authenticated` on all
tenant tables; only explicitly listed columns are granted.

## 9. Error codes raised by the database

| Code                   | SQLSTATE | Meaning                                                 |
| ---------------------- | -------- | ------------------------------------------------------- |
| CCC_UNAUTHENTICATED    | 28000    | No `auth.uid()`                                         |
| CCC_FORBIDDEN          | 42501    | Missing permission or escalation attempt                |
| CCC_NOT_FOUND          | P0002    | Resource missing or not visible                         |
| CCC_LAST_OWNER         | P0001    | Operation would remove the final owner                  |
| CCC_CONFLICT           | 23505    | Duplicate (slug, name, pending invitation)              |
| CCC_INVALID            | 22023    | Invalid argument                                        |
| CCC_INVITATION_INVALID | P0001    | Invitation expired, revoked, used, or for another email |
| CCC_MFA_REQUIRED       | 42501    | Operation needs an AAL2 session                         |

`src/lib/errors.ts` maps these to `AppError` codes for the UI.

## 10. Planned extensions

- **Record-level access (Phase 2):** CRM records gain `owner_member_id` and optional `team_id`;
  permission keys gain scopes (`own`, `team`, `project`, `organization`) evaluated by
  `authz.can_access_record(...)`. Organization-level contact visibility excludes project-scoped
  activities unless `can_access_project` passes for the activity's project.
- **API keys (Phase 2):** scoped keys mapped to permission keys, hashed at rest.
- **Platform administration (Phase 7):** separate `platform_admins` table and `platform` schema;
  break-glass support access grants with expiry and audit.
- **SAML SSO / SCIM (Phase 7).**
