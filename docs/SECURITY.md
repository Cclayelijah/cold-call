# Security

No independent certification (SOC 2, PCI DSS, GDPR, etc.) is claimed.

## Controls implemented in Phase 1

| Area                 | Control                                                                                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tenant isolation     | RLS on every table; composite same-tenant FKs; tenant resolved per request through RLS                                                                   |
| Authorization        | Live permission evaluation in Postgres (`authz.*`); app-layer fast-fail checks; anti-escalation rules; last-owner protection                             |
| Privileged functions | `SECURITY DEFINER` with `set search_path = ''`, fully qualified identifiers, explicit `auth.uid()` checks, `EXECUTE` revoked from `public`/`anon`        |
| Direct DML           | Revoked from `anon`/`authenticated` on tenant tables; column-level grants only for self-owned fields                                                     |
| Authentication       | Supabase Auth (bcrypt password hashing; no plaintext passwords stored); email verification required; minimum password length 10                          |
| MFA                  | TOTP; AAL2 enforced by proxy redirect when a factor exists; org policy requires AAL2 for privileged permissions at the database layer                    |
| Recovery             | Single-use hashed recovery codes; factor reset via server-only admin client; audited                                                                     |
| Sessions             | HTTP-only cookies managed by `@supabase/ssr`; session listing and remote revocation; sign-out-everywhere                                                 |
| Secrets              | Validated by `src/lib/env.ts`; `SUPABASE_SECRET_KEY`, `RESEND_API_KEY` only in `server-only` modules; `.env*` gitignored                                 |
| Metadata             | Authorization never reads `user_metadata`/`app_metadata`                                                                                                 |
| CSP                  | Per-request nonce CSP set in `proxy.ts`; `frame-ancestors 'none'`; `object-src 'none'`; `base-uri 'self'`                                                |
| Headers              | HSTS (production), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` (microphone allowed only for self — required for Phase 3 softphone) |
| CSRF                 | Server actions are POST-only with Next.js origin checks; route handlers that mutate require POST and same-origin                                         |
| Open redirects       | `next` parameters restricted to same-origin relative paths                                                                                               |
| XSS                  | React escaping; no `dangerouslySetInnerHTML` except the TOTP QR image (Supabase-generated data URI rendered via `<img>`)                                 |
| Storage              | Private `avatars` bucket; path-based policies; short-lived signed URLs                                                                                   |
| Audit                | Append-only `audit_logs` for org, member, role, project, invitation and security events                                                                  |
| Logging              | Structured logs with key-based redaction; request correlation IDs                                                                                        |
| Non-discoverability  | Inaccessible orgs/projects return 404; search and realtime filtered by RLS                                                                               |
| Invitations          | 256-bit tokens stored as SHA-256 hashes; bound to invited email; 7-day expiry; single use                                                                |
| Dependencies         | `npm audit --audit-level=high` in CI                                                                                                                     |

## Rate limiting

Phase 1 relies on Supabase Auth's built-in rate limits for signup, sign-in, OTP and password reset
(configured in `supabase/config.toml` and the hosted dashboard). Application-level rate limiting
(Postgres-backed token buckets keyed by IP / user / API key) ships in Phase 2 together with the
public intake endpoints.

## Known gaps / follow-ups

- Access tokens remain valid until expiry (default 1 hour) after session revocation; refresh is
  blocked immediately. Permission changes are not affected (evaluated live).
- CAPTCHA on signup (Supabase Auth hCaptcha/Turnstile) should be enabled in hosted environments.
- Encrypted integration credentials (Supabase Vault) arrive with the first OAuth integration.
- Formal threat model and penetration test before production launch.

## Reporting

Report vulnerabilities privately to the repository owner. Do not open public issues for security
problems.
