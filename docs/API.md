# API

## Status

Phase 1 exposes **no public integration API**. Internal mutations are Next.js server actions;
internal reads go through Supabase PostgREST with the user's JWT and RLS. The only HTTP endpoints
are:

| Method | Path              | Auth                    | Purpose                                                                                    |
| ------ | ----------------- | ----------------------- | ------------------------------------------------------------------------------------------ |
| GET    | `/api/health`     | none                    | Liveness + database reachability. Returns `{ status, checks, requestId }`. No tenant data. |
| GET    | `/auth/callback`  | none (OAuth/PKCE code)  | Exchanges an auth code for a session, then redirects to a same-origin `next` path.         |
| GET    | `/auth/confirm`   | none (email token hash) | Verifies email OTP links (signup, recovery, email change, invite).                         |
| POST   | `/auth/signout`   | session                 | Signs out the current session.                                                             |
| GET    | `/account/export` | session                 | Downloads the user's personal data as JSON.                                                |

Open-redirect protection: `next` parameters must be same-origin relative paths beginning with a
single `/`.

## Server action contract

All server actions return:

```ts
type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: AppErrorCode; message: string; fieldErrors?: Record<string, string[]> } };
```

`AppErrorCode` values: `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `VALIDATION`,
`LAST_OWNER`, `INVITATION_INVALID`, `MFA_REQUIRED`, `RATE_LIMITED`, `INTERNAL`. Database error codes
are listed in `docs/AUTHORIZATION.md` §9.

## Planned public API (Phase 2+)

- Versioned under `/api/v1/...`; OpenAPI 3.1 document served at `/api/v1/openapi.json`.
- Authentication: scoped organization API keys (`ccc_live_...` / `ccc_test_...`), hashed at rest,
  rotatable and revocable, with usage tracking.
- Response envelope: `{ data, meta: { requestId, pagination? } }` or
  `{ error: { code, message, details?, requestId } }`.
- Cursor pagination (`?cursor=&limit=`; max 100).
- Idempotency: `Idempotency-Key` header on all `POST` endpoints, stored 24h.
- First endpoints: `POST /api/v1/intake/{endpointId}` (form/webhook intake), contacts and companies
  CRUD, leads.
- Outbound webhooks: HMAC-SHA256 signatures (`CCC-Signature: t=...,v1=...`), retries with
  exponential backoff, delivery logs.
