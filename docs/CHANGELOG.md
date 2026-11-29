# Changelog

All notable changes. Format based on Keep a Changelog.

## [Unreleased] — Phase 1 Foundation

### Added

- Architecture, product requirements, authorization, schema, roadmap and decision documentation.
- Cursor rules for architecture, security, frontend, database migrations and testing.
- Next.js 16 application scaffold with strict TypeScript, ESLint, Prettier, environment validation,
  structured logging with redaction, request correlation IDs, nonce-based CSP and security headers,
  Sentry wiring with personal-data minimization, and a health check endpoint.
- Supabase schema: profiles, organizations, memberships, permissions registry, system and custom
  roles, teams, projects with ANY/ALL role gates, invitations, append-only audit log,
  notifications, MFA recovery codes, avatars storage, and realtime publication. Tenant isolation
  through composite foreign keys and Row Level Security; all multi-record writes through
  transactional RPCs with anti-escalation and last-owner protection.
- pgTAP authorization suite (192 assertions) covering tenancy, roles, invitations, project gates
  and security controls.
- Identity: sign-up with legal acceptance, email verification, sign-in and sign-out, password
  reset and change, email change, env-flagged Google/Microsoft OAuth, TOTP MFA with single-use
  recovery codes, session list and revocation, profile with avatar, preferences, data export,
  account deletion with ownership checks, and an onboarding wizard.
- Organizations: create, switch, settings, MFA policy for privileged permissions, archive and
  restore, leave, ownership transfer.
- Members and invitations: invite with roles, resend, revoke, accept by the invited email only,
  role changes, suspend, reactivate, remove.
- Roles: permission matrix grouped by category, custom role create/edit/delete, read-only locked
  system roles.
- Teams with member assignment.
- Projects: create, edit, archive/restore, delete, role gates with live access preview.
- Application shell: organization and project switchers, command palette with permission-aware
  search, realtime notifications, keyboard shortcuts, permission-filtered navigation.
- Audit log viewer with area and actor filters.
- Vitest unit tests, including parity checks between the TypeScript registries and the migration
  SQL (permissions, reserved slugs, audit action labels).
- Playwright end-to-end tests for sign-up through onboarding, password reset, MFA enrollment and
  recovery, invitations, immediate role changes, suspension, tenant isolation and project gates.
- GitHub Actions CI: format, lint, typecheck, unit tests, dependency audit, database lint, pgTAP,
  generated-type freshness, and Playwright.

### Security

- Invitation tokens in URL paths are scrubbed from Sentry events, transactions and breadcrumbs.
- End-to-end helpers refuse to run against any non-local Supabase URL, and the test server always
  uses the console email adapter.
