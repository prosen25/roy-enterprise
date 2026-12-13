# Roy Enterprise Marketplace — Technology Stack (Prototype)

| | |
|---|---|
| **Document owner** | Solution Architect, Roy Enterprise Digital |
| **Status** | Draft v0.2 — prototype scope, for review |
| **Date** | 13 Dec 2026 |
| **Source of truth** | [intend.md](intend.md). Section references such as "§5.2" point to that document. |
| **Audience** | Engineering team building the prototype; product owner |

### Change log
| Version | Change |
|---|---|
| v0.1 | Production-grade architecture (Medusa v2, AWS Mumbai, full integrations) |
| v0.2 | **Re-scoped to a prototype:** no external system integrations, no payment gateway, free / cheapest hosting. The v0.1 production direction is kept in short form in §11. |

---

## 1. Summary

The prototype is **one full-stack Next.js application** with a **free-tier PostgreSQL database**, deployed on a **free hosting tier**. Expected running cost is **₹0 per month**.

| Layer | Choice | Cost |
|---|---|---|
| App (UI + API + admin) | **Next.js** (App Router, TypeScript) | Free |
| Hosting | **Vercel Hobby** plan | Free |
| Database | **Neon** serverless PostgreSQL (free tier) | Free |
| Database access | **Prisma** (ORM, migrations, seed data) | Free |
| Login | **Auth.js** with email + password | Free |
| UI | **Tailwind CSS** + **shadcn/ui** in the green theme | Free |
| Product images | Committed to the repo (`/public`), served by the Vercel CDN | Free |

There are **no external integrations**. Payments, shipping, SMS/WhatsApp/email, ERP/GST and CRM are **simulated inside the app** (see §5), so every journey in intend.md can still be demonstrated end to end.

---

## 2. Scope and constraints

| Constraint (from product owner) | What it means for the architecture |
|---|---|
| Prototype only | Optimise for speed of building and ease of demo, not scale. One codebase, one deployment |
| No integrations with other systems | Every intend.md §9 integration is replaced by an in-app mock (§5) |
| No payment gateway | Checkout ends in a **simulated payment** step |
| Free / cheapest cloud | Vercel Hobby + Neon free tier; no paid services |

**Prototype data is fictional.** Product data and demo users are seed data. The prototype must not collect real customer personal data or real payments.

**Out of scope for the prototype** (deferred to production; see §11): real payment, courier, SMS/OTP, email, ERP, GST e-invoicing and CRM integrations; Hindi localisation; PWA; multi-vendor; BMS telemetry; load and penetration testing; data-residency requirements.

---

## 3. Architecture

```mermaid
flowchart LR
  U[Browser<br/>customer · business buyer · admin] --> V[Vercel CDN + serverless]

  subgraph V[Vercel Hobby]
    direction TB
    P[Next.js pages<br/>Server Components]
    SA[Server Actions /<br/>Route Handlers]
    MOD[Domain modules<br/>catalog · cart · orders · rfq ·<br/>warranty · take-back · builder]
    MOCK[Mock adapters<br/>payment · shipping · notifications]
    P --> SA --> MOD --> MOCK
  end

  MOD -->|Prisma| DB[(Neon PostgreSQL<br/>free tier)]
  P --> IMG[/public images/]
```

- **One Next.js app** serves the storefront, the business portal and the admin console (`/admin`, role-protected).
- **Server Actions / Route Handlers** are the API. There is no separate backend service.
- **Domain modules** live in `src/server/modules/*`. Each module has its own data-access and service layer, so the logic can later move into a real commerce backend (§11) without rewriting the UI.
- **Mock adapters** sit behind interfaces (`PaymentProvider`, `ShippingProvider`, `Notifier`). Swapping in real providers later means changing only these classes.

---

## 4. Technology choices

### 4.1 Application

| Concern | Choice | Notes |
|---|---|---|
| Framework | **Next.js 15+** (App Router, React Server Components) | Server rendering keeps pages fast; one deployable |
| Language | **TypeScript** (strict) | |
| Styling | **Tailwind CSS** with green design tokens from intend.md §7.2 | Palette defined once in the Tailwind config / CSS variables |
| Components | **shadcn/ui** (Radix UI) | Accessible, themeable, code lives in the repo |
| Icons / fonts | Lucide; Manrope + Inter via `next/font` | Fonts self-hosted at build time, no runtime calls to Google |
| Forms and validation | React Hook Form + **Zod** | The same schemas validate on the server |
| Client state | Zustand (compare tray, Builder draft); filters kept in the URL | |
| Charts (admin dashboard) | Recharts | |
| PDFs (quotes, recycling certificates, invoices) | `@react-pdf/renderer` on the server | Generated on request, not stored |

### 4.2 Data

| Concern | Choice | Notes |
|---|---|---|
| Database | **Neon PostgreSQL** free tier (0.5 GB storage) | Plenty for a prototype catalogue. Scales to zero when idle, so the first request after a pause may be about 1 s slower |
| ORM | **Prisma** | Schema-first migrations, typed queries, seed script, Prisma Studio for inspecting data |
| Search and filters | PostgreSQL: indexed attribute columns for facets + `pg_trgm` for typo-tolerant search | No separate search engine needed at prototype size |
| Images | Static files in `/public/products/...` | Admin "upload" in the prototype is limited to choosing from a bundled image library |
| Local development | PostgreSQL via Docker Compose, **or** a personal Neon branch | |

### 4.3 Authentication and roles

- **Auth.js (NextAuth v5)** Credentials provider: email + password (hashed with bcrypt / argon2), with sessions in secure httpOnly cookies.
- No Google login and no one-time passwords by SMS, because both need external integrations.
- Roles: `CUSTOMER`, `B2B_BUYER`, `B2B_APPROVER`, `ADMIN`.
- **Seeded demo accounts**, one per persona in intend.md §3 (e.g. `ravi@demo.roy`, `arjun@dealer.demo`, `admin@demo.roy`). A "Log in as demo user" picker on the login page makes demos quick.

### 4.4 Shared calculation library

`src/lib/battery-math/` is a pure TypeScript library with the formulas for the Custom Pack Builder, Battery Finder and backup/range calculators:

- Pack voltage = S × cell voltage; capacity = P × cell Ah; energy (Wh) = V × Ah
- Estimated weight and dimensions from cell count
- Backup hours = (Wh × usable depth of discharge × inverter efficiency) ÷ load W
- Range estimate = (Wh × usable depth of discharge) ÷ consumption (Wh/km)
- Indicative price = cell cost × cell count + BMS + casing + assembly + margin

The browser uses it for instant feedback. The server **recalculates** before saving an order or quote, so prices can't be tampered with. It is covered by unit tests.

---

## 5. Simulated integrations

intend.md §9 lists real integrations. In the prototype, each one is replaced by an in-app mock:

| Real integration (intend.md) | Prototype behaviour |
|---|---|
| Payment gateway (UPI, cards, EMI…) | A **mock payment screen**: the user picks a method (UPI / Card / Net banking / EMI / COD / Bank transfer) and an outcome (**Success / Failure**). The order status updates accordingly. B2B "credit terms" orders skip payment and add to the company's outstanding balance |
| Courier / shipping | A tracking timeline (Placed → Packed → Shipped → Out for delivery → Delivered) that an **admin advances manually**; a fake AWB number is generated. PIN-code serviceability comes from a small seeded table of PIN codes (including a few "not serviceable" ones for demo) |
| SMS / WhatsApp / email | An **in-app notification centre** (bell icon) plus a notification log page in admin. Nothing leaves the app |
| ERP / Tally / stock sync | Stock is managed directly in the app's database through admin |
| GST invoicing / e-invoice | GST calculated in-app (rate configurable per category, default **18%**, to be confirmed with finance). A downloadable invoice PDF is marked **"Prototype – not a tax invoice"** |
| CRM (quotes, dealer leads) | Quote requests and dealer applications are managed in the admin console |
| Reviews | Built in (seeded reviews + users can add their own) |

---

## 6. Feature coverage in the prototype

| intend.md feature | Prototype | Notes |
|---|---|---|
| Catalogue, 9 categories, product pages (§4) | ✅ Full | ~40–60 seeded products across all categories, with spec attributes |
| Search, filters, sort, compare, wishlist (§5.1) | ✅ Full | |
| Battery Finder and calculators (§5.2) | ✅ Full | |
| Custom Pack Builder (§5.2) | ✅ Full | Standard configurations go to the cart; non-standard ones become a quote request |
| Compatibility checker (§5.2) | ✅ Basic | Rule table: voltage, current and connector matching |
| Cart, checkout, coupons, tier pricing (§5.3) | ✅ Full | Mock payment |
| Orders, tracking, invoices (§5.4) | ✅ Simulated | Admin advances the status |
| Warranty registration and claims (§5.4) | ✅ Full | Serial numbers from seed data; photo upload replaced by a text description in the prototype |
| Take-back and Green Credits (§5.4) | ✅ Full | Credits usable at checkout; recycling certificate PDF |
| B2B portal: company accounts, price lists, quotes, credit (§5.5) | ✅ Full | KYC/GST verification simulated by admin approval |
| Learning hub, sustainability, FAQ (§5.6) | ✅ Static | Content as MDX files in the repo (no CMS) |
| Account area (§5.7) | ✅ Full | |
| Admin console (§5.8) | ✅ Core | Products, stock, orders, quotes, warranty, take-back, B2B approvals, coupons, simple dashboard |
| Green design system (§7) | ✅ Full | |
| Phase 3 items (§11) | ❌ | Production only |

---

## 7. Project structure

A single Next.js application; no monorepo is needed for the prototype.

```
roy_enterprise/
├── docs/                    # intend.md, TECH_STACK.md
├── prisma/
│   ├── schema.prisma
│   └── seed.ts              # products, demo users, PIN codes, reviews
├── public/products/         # product images
├── content/learn/           # MDX articles for the learning hub
├── src/
│   ├── app/
│   │   ├── (shop)/          # home, catalogue, product pages, cart, checkout, builder, finder
│   │   ├── (account)/       # orders, quotes, warranty, wishlist, credits
│   │   ├── business/        # B2B portal
│   │   ├── admin/           # admin console (ADMIN role only)
│   │   └── api/             # route handlers (PDFs, etc.)
│   ├── components/
│   │   ├── ui/              # shadcn/ui primitives (green theme)
│   │   └── ...              # product card, spec chips, battery-level indicator
│   ├── server/
│   │   ├── modules/         # catalog, cart, order, rfq, company, warranty, takeback, builder, compatibility
│   │   └── adapters/        # mock payment / shipping / notifier
│   └── lib/
│       ├── battery-math/    # shared formulas (unit-tested)
│       └── validation/      # Zod schemas
├── tests/                   # Playwright end-to-end tests
├── docker-compose.yml       # local PostgreSQL
└── package.json
```

---

## 8. Hosting and deployment (free)

| Item | Service | Free-tier notes |
|---|---|---|
| App hosting + CDN | **Vercel Hobby** | Hobby is for **non-commercial / personal use**, which is fine for an internal prototype. Move to Vercel Pro (~US$20/month) or another host before any commercial launch |
| Database | **Neon free tier** | 0.5 GB storage. Pick the region closest to India that Neon offers. Database branches can give each preview deployment its own copy of the data |
| Domain | `*.vercel.app` subdomain | A custom domain is optional (only the domain registration costs money) |
| Deployment | Vercel Git integration (deploys every push; preview URL per branch) or `vercel deploy` from the CLI | |
| CI | GitHub Actions free minutes: lint, type-check, unit tests | Optional for the prototype |

**Fallback option:** Render free web service + Neon. Render's free instances go to sleep when idle and take ~30–60 s to wake up, so Vercel gives a better demo experience.

**Estimated monthly cost: ₹0.**

---

## 9. Quality, security and testing (proportionate to a prototype)

| Area | Prototype approach |
|---|---|
| Testing | **Vitest** unit tests for `battery-math`, pricing and compatibility rules; **Playwright** for 3–4 key journeys (browse → cart → mock checkout; Custom Pack Builder → quote; warranty claim; admin advances order status) |
| Code quality | ESLint, Prettier, TypeScript strict |
| Security | Hashed passwords, httpOnly session cookies, Zod validation on every server action, role checks on admin and B2B routes, server-side price calculation. No real personal data or payments |
| Accessibility | shadcn/Radix primitives, colour-contrast check of the green palette, keyboard navigation |
| Performance | Server Components, `next/image`, static pages for catalogue and learning hub; Lighthouse check before demos |
| Errors | Vercel's built-in logs (no paid monitoring) |

---

## 10. Prototype risks

| Risk | Mitigation |
|---|---|
| The Vercel Hobby plan doesn't allow commercial use | Prototype is internal/demo only; budget for a paid plan before launch |
| Neon's free tier sleeps when idle, so the first request is slower | Acceptable for demos; open the site a minute before a demo |
| Free-tier storage limits | Keep images in the repo, not the database; seed data is small |
| The prototype gets mistaken for production-ready | Mark every invoice and payment screen "Prototype"; §11 lists what changes for production |

---

## 11. Path from prototype to production (from v0.1)

The prototype is structured so that it can evolve, not be thrown away:

| Prototype | Production direction (v0.1 of this document) |
|---|---|
| Domain modules inside Next.js | Move commerce logic into **Medusa v2** (headless commerce engine) with custom modules; the Next.js UI stays |
| Mock payment adapter | **Razorpay** (UPI, cards, EMI), plus a credit-terms ledger for B2B |
| Mock shipping adapter | **Shiprocket** (couriers that can carry hazardous goods) |
| In-app notifications | MSG91 SMS/OTP, WhatsApp Business API, Amazon SES email |
| PostgreSQL search | **Meilisearch** |
| MDX content | **Payload CMS** |
| Email + password login | Add phone one-time passwords, Google login, and two-factor authentication for admins |
| Vercel Hobby + Neon free | **AWS Mumbai** (ECS, RDS, ElastiCache, CloudFront + WAF) for data residency (DPDP Act) and scale |
| In-app GST | GST e-invoice through a GST Suvidha Provider; ERP (Tally) sync |
| Vercel logs | Sentry, OpenTelemetry, PostHog |

---

## 12. Next steps

1. Review and approve this prototype stack.
2. Agree the seed catalogue (product list and specs per category) with the product owner.
3. Set up the project: Next.js app, Tailwind green theme, Prisma schema, Neon database, Vercel project.
4. Build in this order: design system → catalogue and product pages → cart and mock checkout → Builder and Finder → account area → B2B portal → admin → warranty and take-back.
