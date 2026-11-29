# Implementation Status

Last updated: 2026-11-18. Phase 1 (Foundation) is implemented and verified against the local Supabase
stack. It has not yet been deployed or applied to the hosted Supabase project.

## Phase 1 backlog

| #   | Area                                                                                          | Status | Notes                                                                                                                     |
| --- | --------------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------- |
| 1   | Tooling, env validation, logger, correlation IDs, Sentry wiring, security headers/CSP, health | Done   | Sentry is inactive until `NEXT_PUBLIC_SENTRY_DSN` is set.                                                                 |
| 2   | Design system, shadcn/ui primitives, data table                                               | Done   |                                                                                                                           |
| 3   | Supabase configuration, migrations, seed data, generated types                                | Done   | Local only. Migrations are not yet pushed to the hosted project.                                                          |
| 4   | Identity and account                                                                          | Done   | Google/Microsoft OAuth are behind env flags and need provider credentials. See "Known gaps".                              |
| 5   | Organizations                                                                                 | Done   | Create, switch, settings, MFA policy, archive/restore, leave, transfer ownership.                                         |
| 6   | Members and invitations                                                                       | Done   | Email goes through the console adapter until Resend is configured; the inviter always sees the link once.                 |
| 7   | Roles and permissions                                                                         | Done   | Permission matrix with anti-escalation (permissions the editor lacks are disabled), locked system roles, multi-role.      |
| 8   | Teams                                                                                         | Done   | Teams organize people only; they grant no permissions.                                                                    |
| 9   | Projects with role gates and access preview                                                   | Done   |                                                                                                                           |
| 10  | App shell                                                                                     | Done   | Switchers, command palette with RLS-filtered search, realtime notifications, keyboard shortcuts, permission-filtered nav. |
| 11  | Audit log and viewer                                                                          | Done   | Append-only; filter by area and actor; paginated.                                                                         |
| 12  | Tests and CI                                                                                  | Done   | All suites pass locally. The GitHub Actions workflow has not run yet because the repository has not been pushed.          |

## Verification (local, 2026-11-18)

| Check                           | Result              |
| ------------------------------- | ------------------- |
| `npm run lint`                  | Clean               |
| `npm run typecheck`             | Clean               |
| `npm run format:check`          | Clean               |
| `npm test` (Vitest)             | 112 passed          |
| `npm run test:db` (pgTAP)       | 192 passed          |
| `npm run db:lint`               | No schema errors    |
| `npm run test:e2e` (Playwright) | 9 passed            |
| `next build`                    | Succeeds            |
| `npm audit --audit-level=high`  | No high or critical |

`npm audit` reports four moderate advisories in `minimatch`, reached only through the `shadcn` CLI's
`ts-morph` dependency (code generation, not request handling). The suggested fix downgrades
`shadcn` to 1.0, so it is tracked rather than forced.

## Known gaps and follow-ups

- **Hosted Supabase project** (`bstxbpcszrmruaoihshk`): migrations not applied; awaiting explicit
  approval. Auth settings in `supabase/config.toml` (MFA, password policy, email templates, redirect
  URLs, rate limits) must be mirrored in the hosted dashboard or with `supabase config push`.
- **OAuth:** Google and Microsoft buttons appear only when their flags are `true`; the providers
  also need client credentials in Supabase Auth.
- **Email:** invitation emails need `EMAIL_PROVIDER=resend`, `RESEND_API_KEY` and a verified
  sending domain. Auth emails use Supabase's mailer (Mailpit locally); production needs custom SMTP.
- **Notification email preferences:** stored but not exposed in the UI, because no notification
  emails are sent yet (ADR-015). In-app preferences for invitations and membership are enforced in
  the database; security notices are always delivered.
- **Legal documents:** `/terms` and `/privacy` are drafts marked "pending legal review". They must
  be reviewed by counsel before public launch. No compliance certification is claimed.
- **Deployment:** no Vercel project, production domain or Sentry project is configured yet.

## Phases 2–7

Not started. See `docs/ROADMAP.md`.
