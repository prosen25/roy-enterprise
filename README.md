# Roy Enterprise Marketplace (prototype)

Phase **P0 — Foundation**: themed app shell, Auth.js sign-in with demo accounts, roles, static pages, admin shell.
See `docs/PLAN.md`, `docs/SPEC.md`, `docs/TECH_STACK.md`.

## Setup

```bash
pnpm install
cp .env.example .env          # set AUTH_SECRET
docker compose up -d          # or: pnpm db:local  (embedded Postgres, no Docker)
pnpm db:migrate               # apply migrations
pnpm db:seed                  # demo users (password Demo@1234) + default settings
pnpm dev
```

## Scripts

| Command                                              | Purpose                                             |
| ---------------------------------------------------- | --------------------------------------------------- |
| `pnpm lint` / `pnpm typecheck` / `pnpm format:check` | Static checks                                       |
| `pnpm test`                                          | Vitest unit tests                                   |
| `pnpm build && pnpm test:e2e`                        | Playwright end-to-end (needs a migrated, seeded DB) |
| `pnpm db:reset`                                      | Drop, migrate; then run `pnpm db:seed`              |

## Demo accounts

`ravi@demo.roy`, `priya@demo.roy`, `admin@demo.roy` (and others in `src/lib/demo-accounts.ts`); password `Demo@1234`.
Use the "Try a demo account" picker on `/login`.

## Deploying (Vercel + Neon)

Set `DATABASE_URL` (pooled), `DIRECT_URL` (direct), `AUTH_SECRET`, `AUTH_TRUST_HOST=true`; run `pnpm db:deploy && pnpm db:seed` against the Neon branch.
