# Deployment

> Accessing or modifying staging/production infrastructure requires explicit authorization from the
> project owner. Never run destructive commands (`db reset --linked`, dropping data) against hosted
> projects.

## Environments

| Env        | App                                    | Database                                    | Notes                                                   |
| ---------- | -------------------------------------- | ------------------------------------------- | ------------------------------------------------------- |
| Local      | `npm run dev` (http://localhost:3000)  | `npx supabase start` (Docker)               | Mailpit at http://127.0.0.1:55324                       |
| Staging    | Vercel preview (not yet configured)    | Supabase `bstxbpcszrmruaoihshk`             | Hosted in a separate Supabase account                   |
| Production | Vercel production (not yet configured) | Separate Supabase project (not yet created) | Requires legal review before enabling dialing (Phase 3) |

## Environment variables

See `.env.example` for the authoritative list. Required:

| Variable                                                                | Exposure        | Purpose                                             |
| ----------------------------------------------------------------------- | --------------- | --------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`                                              | public          | Supabase API URL                                    |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`                                  | public          | Publishable (anon) key                              |
| `NEXT_PUBLIC_SITE_URL`                                                  | public          | Absolute app URL used for auth redirects and emails |
| `SUPABASE_SECRET_KEY`                                                   | **server only** | Admin API for MFA recovery and account deletion     |
| `EMAIL_PROVIDER`                                                        | server          | `console` (default) or `resend`                     |
| `RESEND_API_KEY`, `EMAIL_FROM`                                          | server          | Required when `EMAIL_PROVIDER=resend`               |
| `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED`, `NEXT_PUBLIC_AUTH_MICROSOFT_ENABLED` | public          | Show OAuth buttons                                  |
| `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ENVIRONMENT`                          | public/server   | Error monitoring (optional)                         |

## Local setup

```bash
npm ci
npm run db:start              # starts Supabase in Docker, applies migrations + seed
cp .env.example .env.local    # fill values printed by `npx supabase status -o env`
npm run dev
```

## Hosted Supabase (staging) — one-time

1. `npx supabase login` (account that owns `bstxbpcszrmruaoihshk`).
2. `npx supabase link --project-ref bstxbpcszrmruaoihshk`.
3. Review pending migrations: `npx supabase db push --dry-run`.
4. Apply (requires approval): `npx supabase db push`.
5. Dashboard → Authentication:
   - **URL configuration:** Site URL = staging app URL; add `<site>/auth/callback` and
     `<site>/auth/confirm` to redirect URLs (plus `http://localhost:3000/**` for local testing).
   - **Email templates:** use the templates in `supabase/templates/` (they link to
     `/auth/confirm?token_hash=...&type=...`, which works across browsers/devices).
   - **SMTP:** configure Resend SMTP (the built-in sender is heavily rate-limited).
   - **MFA:** TOTP enabled (default).
   - **Password policy:** minimum length 10, require letters and digits.
   - **Providers:** Google / Azure when credentials exist; then set the `NEXT_PUBLIC_AUTH_*` flags.
   - **Attack protection:** enable CAPTCHA and leaked-password protection where available.
6. Copy the secret key (Settings → API keys) into the deployment environment as
   `SUPABASE_SECRET_KEY`. Never commit it.

## Vercel (not yet configured)

- Framework preset Next.js; `npm ci`; `npm run build`.
- Set env vars per environment (Preview → staging Supabase, Production → production Supabase).
- Sentry source maps: add `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` and wrap the config
  with `withSentryConfig` when monitoring is turned on.

## Migrations policy

- Every schema change is a new timestamped file in `supabase/migrations/`; never edit an applied
  migration.
- CI replays all migrations from scratch on every run.
- Apply to staging before production; production pushes require approval and a fresh backup.

## Backups, restore and rollback

- Supabase hosted projects provide daily backups (PITR on paid plans). Before each production
  migration: confirm the latest backup timestamp.
- Application rollback: promote the previous Vercel deployment.
- Database rollback: forward-fix migrations are preferred; destructive rollbacks require a restore
  plan reviewed by the owner.

## Incident response (initial)

1. Triage via Sentry + `/api/health` + Supabase logs.
2. If tenant isolation or data exposure is suspected: disable affected routes (feature flag or
   rollback), preserve logs, notify the owner immediately.
3. Record timeline, impact and remediation in `docs/CHANGELOG.md` and a post-incident note.
