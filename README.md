# Roy Enterprise Marketplace (prototype)

Phases **P0 — Foundation** (themed shell, Auth.js sign-in, roles, static pages, admin shell) and **P1 — Catalogue and discovery**
(9 categories / 59 seeded products, faceted browse, spec-aware search, product pages, compare, wishlist, PIN-code check, notify-me)
and **P2 — Cart, checkout and orders** (cart, coupons, mock payment, orders and tracking, invoice PDF, notifications, account pages,
verified-buyer reviews, minimal order admin)
and **P3 — Guided selling** (Battery Finder, backup and range calculators, compatibility checker).
See `docs/PLAN.md`, `docs/SPEC.md`, `docs/TECH_STACK.md`.

## Setup

```bash
pnpm install
cp .env.example .env          # set AUTH_SECRET
docker compose up -d          # or: pnpm db:local  (embedded Postgres, no Docker)
pnpm db:migrate               # apply migrations
pnpm db:seed                  # demo users (password Demo@1234), settings, catalogue, reviews, PIN codes (idempotent)
pnpm dev
```

## Scripts

| Command                                              | Purpose                                              |
| ---------------------------------------------------- | ---------------------------------------------------- |
| `pnpm lint` / `pnpm typecheck` / `pnpm format:check` | Static checks                                        |
| `pnpm test`                                          | Vitest unit + DB integration tests (needs seeded DB) |
| `pnpm test:coverage`                                 | Same, with the ≥ 90% `battery-math` coverage gate    |
| `pnpm build && pnpm test:e2e`                        | Playwright end-to-end (needs a migrated, seeded DB)  |
| `pnpm db:reset`                                      | Drop, migrate; then run `pnpm db:seed`               |

## Demo accounts

`ravi@demo.roy`, `priya@demo.roy` (and others in `src/lib/demo-accounts.ts`); password `Demo@1234`.
Use the "Try a demo account" picker on `/login`.

`admin@demo.roy` uses the same password locally, and is in the picker only when `DEMO_ADMIN_LOGIN=true`.
On a public deployment leave that unset and seed with a private `ADMIN_PASSWORD`.

## Deploying (Vercel + Neon)

Set `DATABASE_URL` (pooled), `DIRECT_URL` (direct), `AUTH_SECRET`, `AUTH_TRUST_HOST=true`; run `pnpm db:deploy && pnpm db:seed` against the Neon branch.

## P1 notes

- **Catalogue data**: `prisma/seed/p1-catalog-data.ts` (products, PIN codes, reviewer names). Re-running `pnpm db:seed` resets catalogue stock and prices to the seed values.
- **Product images** are generated illustrations in `public/products/` (`pnpm tsx scripts/gen-product-images.ts` regenerates them). Datasheets and safety sheets are generated PDFs served from `/documents/[slug]/[doc]`.
- **Search** uses PostgreSQL `pg_trgm` (enabled by the P1 migration; available on Neon). Spec tokens such as `48v 30ah lfp` become filters.
- **Facets and filtering** run in memory over the ~60 active products; revisit if the catalogue grows past a few thousand.
- Request bulk quote / Customise this pack stay hidden until P7 and P4.

## P2 notes

- **Turn it on** with `FEATURE_CART=true`; with it off, the cart, checkout, order and account-order pages return 404.
- **Deploying P2**: set `FEATURE_CART=true` in Vercel, then run `pnpm db:deploy && pnpm db:seed` against the database (migrations do not run during the Vercel build).
- **Money** is stored in whole rupees like product prices; fields ending in `Paise` hold the GST split.
- **Pricing** has one entry point, `priceCart()` in `src/lib/orders/pricing.ts`. The server always recalculates.
- **Seeded coupons**: `GREEN10`, `WELCOME200`, `DIYDAY15`, `EXPIRED50`. The home state for CGST/SGST is the `company.state` setting (West Bengal).
- **Differences from SPEC**: an unpaid (`PENDING_PAYMENT`) order can also be cancelled, so it can release its coupon.
- **Deferred**: quote for cart (P7), returns and Green Credits (P8), business pricing and B2B payments (P6), admin order filters (P5).

## P3 notes

- **All formulas and rules** are in `src/lib/battery-math/` (pure TypeScript, shared with the Pack Builder in P4).
- **Deploying P3**: run `pnpm db:deploy && pnpm db:seed` against the database (new `CompatibilityRule` table). No new flag.
- **Finder answers** are kept in the URL, so results can be reloaded and shared.
- **Choices where SPEC is silent**: "Lightest (NMC)" also accepts LiPo; with no chemistry preference each battery is checked against its own depth of discharge; a nickel strip is rated at 10 A; "Frequently bought together" shows one item per kind and no spare BMS for a pack that has one.
- **Deferred**: "Build a custom pack" stays hidden until P4 (`FEATURE_PACK_BUILDER`); "Talk to us" opens `/contact` until P7.
