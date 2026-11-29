# Integrations

Every external provider is accessed through an interface in `src/integrations/<capability>/` with a
live adapter and a **development adapter** that never contacts real recipients. Adapter selection
is validated in `src/lib/env.ts`.

## Built (Phase 1)

### Supabase (Auth, Postgres, Storage, Realtime)

- Browser and server clients use the **publishable key** with the user's session.
- `src/lib/supabase/admin.ts` (`server-only`) uses `SUPABASE_SECRET_KEY` for exactly two flows:
  MFA recovery (delete TOTP factors) and account deletion (delete auth user). Never imported by
  client code.
- OAuth providers: Google (`google`) and Microsoft (`azure`). Buttons appear only when
  `NEXT_PUBLIC_AUTH_GOOGLE_ENABLED=true` / `NEXT_PUBLIC_AUTH_MICROSOFT_ENABLED=true` and the provider
  is configured in Supabase (local: `supabase/config.toml` `[auth.external.*]` with
  `SUPABASE_AUTH_EXTERNAL_*` env vars; hosted: dashboard).

### Email — `EmailProvider`

| Adapter                | When                                                      | Behavior                                                                                                       |
| ---------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `ResendEmailProvider`  | `EMAIL_PROVIDER=resend` + `RESEND_API_KEY` + `EMAIL_FROM` | Sends via Resend API. Errors are logged and surfaced.                                                          |
| `ConsoleEmailProvider` | `EMAIL_PROVIDER=console` (default in development)         | Logs recipient + subject (body redacted of tokens) and never sends. UI states that email delivery is disabled. |

Used for organization invitations. Supabase Auth emails (verification, reset, email change) are sent
by Supabase itself: locally captured by Mailpit (http://127.0.0.1:55324); in hosted environments
configure custom SMTP (Resend SMTP recommended) in the Supabase dashboard.

### Sentry

`@sentry/nextjs` initializes only when `NEXT_PUBLIC_SENTRY_DSN` is set. `sendDefaultPii` is off.
Source map upload is configured at deployment time (see `docs/DEPLOYMENT.md`).

## Planned

| Capability             | Provider                                       | Phase | Notes                                                                                                                                          |
| ---------------------- | ---------------------------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Background jobs        | Trigger.dev                                    | 2     | Imports, exports, webhooks, automation, sequences                                                                                              |
| Telephony              | Twilio Programmable Voice + Voice JS SDK       | 3     | Short-lived access tokens; webhook signature validation with Twilio's official helper; simulated adapter for dev/test (no real calls in tests) |
| DNC screening          | Federal/state registries via licensed provider | 3     | Fail closed when unavailable                                                                                                                   |
| AI                     | OpenAI                                         | 5     | Usage/cost metering; untrusted-input handling; fixture adapter in tests                                                                        |
| Enrichment / directory | Licensed providers only                        | 5     | Respect provider ToS; preserve source URLs and timestamps                                                                                      |
| Calendar               | Google Calendar, Microsoft Graph               | 4     | OAuth; tokens encrypted with Supabase Vault                                                                                                    |
| Mail                   | Gmail API, Microsoft Graph                     | 5     | Channel consent enforcement                                                                                                                    |
| Payments               | Stripe                                         | 6     | Webhook signature verification; idempotent event processing; test mode outside production                                                      |
| Social                 | Official APIs / Metricool                      | 6     | Platform rate limits                                                                                                                           |
| Accounting             | QuickBooks                                     | 6+    | Export first                                                                                                                                   |
