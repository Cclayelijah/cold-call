# Cold Call Complex (CCC)

**Prospect. Connect. Convert. Scale.** — coldcallcomplex.com

Cold Call Complex is a multi-tenant sales platform combining a CRM, sales engagement and calling
center, prospecting, marketing and business management. This repository is a modular monolith built
on Next.js (App Router), TypeScript (strict), Supabase and Tailwind CSS / shadcn/ui.

Current status: **Phase 1 (Foundation)**. See `docs/IMPLEMENTATION_STATUS.md`.

## Quick start

Prerequisites: Node 22+, npm, Docker (for the local Supabase stack).

```bash
npm ci
npm run db:start                 # local Supabase in Docker: migrations + seed
npx supabase status -o env       # copy API URL + publishable key + secret key
cp .env.example .env.local       # and fill the values
npm run dev                      # http://localhost:3000
```

Local auth emails land in Mailpit: http://127.0.0.1:55324. Seeded demo users (fictional) are listed
in `supabase/seed.sql`.

## Scripts

| Script                                      | Purpose                                             |
| ------------------------------------------- | --------------------------------------------------- |
| `npm run dev` / `build` / `start`           | Next.js                                             |
| `npm run lint` / `typecheck` / `format`     | Static checks                                       |
| `npm test`                                  | Vitest unit tests                                   |
| `npm run test:db`                           | pgTAP database/authorization tests (local Supabase) |
| `npm run test:e2e`                          | Playwright end-to-end tests (local Supabase)        |
| `npm run check`                             | lint + typecheck + unit tests                       |
| `npm run db:start` / `db:stop` / `db:reset` | Local Supabase lifecycle                            |
| `npm run db:types`                          | Regenerate `src/lib/supabase/database.types.ts`     |

## Documentation

| Doc                                                            | Purpose                                      |
| -------------------------------------------------------------- | -------------------------------------------- |
| [AGENTS.md](AGENTS.md)                                         | Working rules for contributors and AI agents |
| [docs/PRODUCT_REQUIREMENTS.md](docs/PRODUCT_REQUIREMENTS.md)   | Product requirements (source of truth)       |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)                   | System architecture and module boundaries    |
| [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md)             | Schema and conventions                       |
| [docs/AUTHORIZATION.md](docs/AUTHORIZATION.md)                 | Permissions, roles, project gates, RLS       |
| [docs/API.md](docs/API.md)                                     | HTTP endpoints and action contracts          |
| [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md)                   | Providers and development adapters           |
| [docs/COMPLIANCE.md](docs/COMPLIANCE.md)                       | Compliance design                            |
| [docs/SECURITY.md](docs/SECURITY.md)                           | Security controls and known gaps             |
| [docs/ROADMAP.md](docs/ROADMAP.md)                             | Phased backlog and acceptance criteria       |
| [docs/TESTING.md](docs/TESTING.md)                             | Test strategy                                |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)                       | Environments, hosted setup, rollback         |
| [docs/DECISIONS.md](docs/DECISIONS.md)                         | Architecture decision records                |
| [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) | What exists today                            |
| [docs/CHANGELOG.md](docs/CHANGELOG.md)                         | Changes                                      |
