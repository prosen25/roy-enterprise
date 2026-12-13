# Roy Enterprise Marketplace — Delivery Plan (Prototype)

| | |
|---|---|
| **Status** | Draft v0.1 — for review |
| **Date** | 13 Dec 2026 |
| **Derived from** | [intend.md](intend.md) · [TECH_STACK.md](TECH_STACK.md) v0.2 · [SPEC.md](SPEC.md) v0.1 |
| **Audience** | Product owner (approval of phases) and the engineering team building the prototype |

This plan splits the build into **10 phases (P0–P9)**. Each phase is a **vertical slice**: it has its own data model changes, seed data, user interface, tests and a demo. Each phase can be **built, tested, deployed and accepted on its own**, given only the phases it depends on.

The requirement IDs (`FR-…`, `BR-…`, `NFR-…`, `AC`) and section numbers (§) refer to SPEC.md.

---

## 1. Phase overview

| Phase | Name | Outcome you can demo | Depends on | Est. effort* |
|---|---|---|---|---|
| **P0** | Foundation | App shell in the green theme, sign-in with demo accounts, deployed on Vercel + Neon | — | 3–4 days |
| **P1** | Catalogue and discovery | Browse, filter, search, compare, view product pages, wishlist | P0 | 6–8 days |
| **P2** | Cart, checkout and orders | Buy with the mock payment, track the order, invoice PDF, notifications | P1 | 7–9 days |
| **P3** | Guided selling | Battery Finder, calculators, compatibility checker | P1 | 4–5 days |
| **P4** | Custom Pack Builder | Design a pack, save/share it, add it to the cart | P2, P3 | 4–5 days |
| **P5** | Admin console | Manage products, stock, coupons, settings; dashboard; audit log | P2 | 5–7 days |
| **P6** | Business (B2B) portal | Company sign-up and approval, business prices, quick order, approvals, credit terms | P2, P5 | 6–8 days |
| **P7** | Quotes (RFQ) | Request → quote → negotiate → accept → order | P2, P5 (P4 and P6 entry points used if present) | 4–5 days |
| **P8** | After-sales and green programme | Warranty, returns, take-back, Green Credits, certificates | P2, P5 | 5–6 days |
| **P9** | Content, polish and release | Learning hub, home page, FAQ, accessibility/performance pass, full end-to-end suite, demo script | P1–P8 | 4–6 days |

\* Effort is in developer-days for one full-stack developer, a rough estimate. **Total ≈ 48–63 developer-days** (about 10–13 weeks for one developer, or 6–8 weeks for two developers working on parallel tracks).

### 1.1 Dependency graph

```mermaid
flowchart LR
  P0[P0 Foundation] --> P1[P1 Catalogue]
  P1 --> P2[P2 Cart & Checkout]
  P1 --> P3[P3 Guided selling]
  P2 --> P4[P4 Pack Builder]
  P3 --> P4
  P2 --> P5[P5 Admin console]
  P5 --> P6[P6 B2B portal]
  P5 --> P7[P7 Quotes]
  P5 --> P8[P8 After-sales & green]
  P4 -.optional entry point.-> P7
  P6 -.credit terms on accept.-> P7
  P4 --> P9[P9 Content & release]
  P6 --> P9
  P7 --> P9
  P8 --> P9
```

### 1.2 Suggested schedule

| Week | Developer A | Developer B |
|---|---|---|
| 1 | P0 | P0 (design tokens, UI components) |
| 2–3 | P1 | P1 (listing/product page UI) → P3 |
| 4–5 | P2 | P3 → P4 (UI first, connects to the cart once P2 is ready) |
| 5–6 | P5 | P4 → P8 |
| 6–7 | P6 | P8 |
| 7–8 | P7 | P9 |

With one developer, follow the phase order P0 → P9.

---

## 2. Working agreement (applies to every phase)

### 2.1 Definition of Done for a phase
A phase is **accepted** only when all of the following are true:
1. Every requirement ID listed for the phase is implemented, or is listed as **deferred** with a reason.
2. **Unit and integration tests** for the phase pass in CI; the phase's **end-to-end tests** pass against a preview deployment.
3. The **phase seed data** loads on a fresh database (`pnpm db:reset`) without errors.
4. Lint, type-check and build pass, with no new accessibility violations (axe) on the phase's pages.
5. The phase is **deployed to its Vercel preview URL** and the **phase demo script** (in §4 for each phase) has been run by the product owner, who signs it off.
6. Earlier phases' tests still pass (regression).

### 2.2 How independence is achieved
- **Database migrations per phase.** Each phase adds its own Prisma models/fields in one or more migrations. Nothing is removed from earlier phases.
- **Seed data split per phase.** Files `prisma/seed/p0-users.ts`, `p1-catalog.ts`, `p2-orders.ts`, … run in phase order. Seeding up to phase *N* gives a working demo of phase *N*.
- **Feature flags** (`src/config/features.ts`, read from environment variables) hide menu links and buttons for phases not yet built. For example, the product page's **"Customise this pack"** button appears only once `FEATURE_PACK_BUILDER=true`.
- **Interfaces before integrations.** Mock adapters (payment, shipping, notifier) and the `battery-math` library expose stable interfaces, so later phases plug in without changing earlier code.
- **Tests per phase.** Tests are grouped by phase (`tests/e2e/p2-*.spec.ts`), so each phase can be verified on its own.

### 2.3 Branching and environments
- Trunk-based development: one short-lived branch per task, merged to `main` through a pull request with CI checks.
- Every pull request gets a **Vercel preview URL** with its own Neon database branch, seeded on deploy.
- A phase is tagged when accepted (`phase-p2-accepted`), so the demo for any phase can be reproduced.

---

## 3. Phase-to-spec traceability

| SPEC section | Phase |
|---|---|
| §1 Roles, demo accounts | P0 (users), P6 (companies), each phase adds its demo-account state |
| §2.1 Storefront routes | P1, P2, P3, P4, P9 |
| §2.2 Account routes | P2 (orders, profile, addresses, notifications), P1 (wishlist), P4 (pack configs), P7 (quotes), P8 (warranty, take-back, credits) |
| §2.3 Business portal | P6 |
| §2.4 Admin routes | P2 (minimal order admin), P5, then P6, P7 and P8 each add their admin pages |
| §3 Data model | Split per phase (see each phase) |
| §4.1–4.4, 4.6–4.8 Pricing, GST, shipping, coupons, stock, payments, numbering | P2 (business pricing part of §4.1 in P6) |
| §4.5 Green Credits, §4.9 Serial numbers, §4.10 Returns | P8 |
| §5.1 Order state machine | P2 (approval states in P6) |
| §5.2 Quote, §5.3 Company, §5.4–5.6 Warranty / take-back / returns | P7, P6, P8 |
| §6.1 Catalogue and search | P1 (reviews: display in P1, writing in P2) |
| §6.2 Finder and calculators, §6.4 Compatibility | P3 |
| §6.3 Pack Builder | P4 |
| §6.5–6.6 Cart, checkout, orders | P2 (returns in P8) |
| §6.7–6.8 Warranty, take-back | P8 |
| §6.9 B2B, §6.10 Quotes | P6, P7 |
| §6.11 Content | P9 (static legal/about pages in P0) |
| §6.12 Account | P2 (data export / delete in P9) |
| §6.13 + §8 Notifications | P2 (framework and order events); each later phase adds its own events |
| §7 Admin | P5 (core), P6, P7 and P8 (their queues) |
| §9 Seed data | Split per phase |
| §10 UI | P0 (tokens and base components), then component by component |
| §11 Non-functional, §12 Testing | Every phase; final audit in P9 |

---

## 4. Phases in detail

### P0 — Foundation

**Goal:** a deployed, themed, empty shell with working authentication and roles, so every later phase only adds features.

**Scope**
- Next.js (App Router, TypeScript strict), pnpm, ESLint, Prettier, Vitest, Playwright set up.
- Tailwind with the design tokens from SPEC §10.1; fonts (Manrope, Inter); shadcn/ui installed and themed.
- Base components: Button, Input, Select, Card, Badge, `SpecChip`, `BatteryLevel`, `StatusChip`, `EmptyState`, Toast, Dialog, Skeleton.
- Layout: sticky header (logo, placeholder search, menu, account, cart icon), footer, `PrototypeBanner`, mobile menu.
- Prisma + Neon connection; Docker Compose PostgreSQL for local development.
- Auth.js credentials login, registration (FR-ACC fields), logout, roles (`CUSTOMER`, `ADMIN`; B2B roles added in P6), middleware protecting `/account/*` and `/admin/*`.
- Login page with the **"Try a demo account"** picker.
- Static pages: `/about`, `/certifications`, `/contact` (form saved as an `Enquiry`), `/legal/*` (placeholder text).
- Feature-flag module; `/admin` shell (sidebar, empty dashboard).
- CI (GitHub Actions: lint, type-check, unit tests, build); Vercel project + Neon branch per preview.

**Data model:** `User`, `Address`, `Enquiry`, `Setting`, `AuditLog` (table only).
**Seed:** `p0-users.ts` creates the 6 demo users (SPEC §1.3) without their later-phase state; default settings.

**Tests**
- Unit: password rules, role guard helper.
- E2E `p0-auth`: register → log in → log out; a customer is redirected away from `/admin`; the admin can open `/admin`; a demo-account login works.

**Demo script**
1. Open the preview URL on desktop and mobile and check the green theme, header, footer and banner.
2. Log in as `ravi@demo.roy` from the picker, open `/account`, then log out.
3. Log in as `admin@demo.roy` and open `/admin`.
4. Try `/admin` as Ravi and confirm it is blocked.

**Exit criteria:** Definition of Done (§2.1); Lighthouse Accessibility ≥ 95 on the home shell.

---

### P1 — Catalogue and discovery

**Goal:** customers can find and evaluate any product.

**Scope:** FR-CAT-01 to 09 (reviews **display only**; writing reviews comes in P2), FR-SRCH-01 to 04, product-page PIN-code check (from BR-SHP: serviceability + estimated delivery date only), `ProductCard`, `PriceBlock` (retail + tier table), `PinCodeChecker`, `CompareTray`, recently viewed, wishlist, "Notify me" (creates a `StockAlert`; the notification is sent in P5), SEO for product and listing pages (NFR-02 portion), sitemap.

The product page's **Add to cart** and **Buy now** buttons are hidden behind `FEATURE_CART` until P2. **Request bulk quote** and **Customise this pack** are flagged off until P7 and P4.

**Data model:** `Category`, `Product` (all spec attributes), `PriceTier`, `Review`, `WishlistItem`, `StockAlert`, `PinCode`. PostgreSQL `pg_trgm` extension + indexes on the facet columns.
**Seed:** `p1-catalog.ts` creates the 9 categories, about 55 products (SPEC §9.1) with images and documents, default tiers, about 80 reviews and about 40 PIN codes including the edge cases.

**Tests**
- Unit: search query parser (`48v 30ah lfp` → filters; synonyms; typos), facet count builder, tier-price display.
- Integration: listing query with combined filters and sorting; trigram search returns "lithium" for "lithum".
- E2E `p1-browse`: mega-menu → category → apply 3 filters → reload keeps the filters (AC) → product page → variant switch → PIN code `799001` shows "not serviceable" → add 3 products to compare → compare table highlights differences → wishlist (signed in).
- E2E `p1-search`: autocomplete; the `48v 30ah lfp` AC; zero-result suggestions.

**Demo script:** search "48v lfp", narrow with filters, open a pack, switch variant, check PIN code 400001 and then 744101 (hazmat restriction text shown), compare 3 packs, add one to the wishlist, mark an out-of-stock item "Notify me".

**Exit criteria:** Definition of Done; Lighthouse Performance ≥ 85 and SEO ≥ 95 on listing and product pages.

---

### P2 — Cart, checkout and orders

**Goal:** a complete purchase journey with simulated payment and delivery.

**Scope**
- Cart: FR-CRT-01 to 05 (FR-CRT-06 "quote for cart" is part of P7). Pricing engine §4.1 (retail + tiers; business discount added in P6). GST §4.2. Shipping and hazmat fees §4.3. Coupons §4.4. Stock rules §4.6 (the back-in-stock trigger comes in P5). Payment methods §4.7, excluding the B2B methods (P6). Numbering §4.8.
- Checkout: FR-CHK-01 to 06, including sign-up inside checkout and the **mock payment adapter** (`PaymentProvider`).
- Orders: FR-ORD-01, 02, 03, 05, 06 (returns, FR-ORD-04, come in P8). Order state machine §5.1 excluding approval states. **Mock shipping adapter** (fake AWB, courier name).
- **Minimal admin order screens** (part of §7.4): order list and detail with **Advance status**, **Simulate full delivery** and **Cancel**, so tracking can be tested without waiting for P5.
- **Notifications framework**: `Notifier` adapter, `Notification` model, header bell, `/account/notifications`, order events from §8.
- Account: `/account`, orders, addresses, profile, notification preferences.
- Writing reviews (FR-CAT-09, verified buyers with a DELIVERED order).

**Data model:** `Cart`, `CartItem` (product lines only; `packConfigId` added in P4), `Coupon`, `CouponRedemption`, `Order`, `OrderItem`, `OrderEvent`, `Payment`, `Notification`.
**Seed:** `p2-orders.ts` creates coupons (GREEN10, WELCOME200, DIYDAY15, EXPIRED50), Ravi's 2 delivered orders, Priya's shipped order, and about 30 historical orders over 30 days (for the P5 dashboard).

**Tests**
- Unit: price calculation (tiers, coupon cap, rounding), GST split CGST+SGST vs IGST, shipping/hazmat fee thresholds, COD/EMI eligibility, order state transition guards, order-number generator.
- Integration: place-order transaction; **stock race** (two concurrent orders for the last unit → exactly one succeeds, AC); failed payment does not reduce stock; retry confirms the same order (AC); cancelling restores stock and coupon usage; guest cart merges on sign-in.
- E2E `p2-checkout` (SPEC E2E-1, first half): search → add to cart → sign up in checkout → UPI success → confirmation → admin simulates delivery → timeline shows Delivered → invoice PDF downloads.
- E2E `p2-payment-fail`: card failure → retry page → success.
- E2E `p2-fees`: ₹4,800 cart pays shipping; at ₹5,000 shipping is free (AC).

**Demo script:** add 12 chargers and see the 5% tier price; apply GREEN10; try PIN 744101 with a pack (blocked); place an order with Card → Simulate failure → retry with UPI → success; as admin, advance the order to Delivered; as the customer, see the notifications and timeline; download the invoice; write a review; reorder.

**Exit criteria:** Definition of Done; all P2 acceptance criteria from SPEC §6.5 pass.

---

### P3 — Guided selling (Finder, calculators, compatibility)

**Goal:** help customers who don't know which battery they need. This phase can be built **in parallel with P2**.

**Scope:** shared `src/lib/battery-math` library (finder requirement, backup and range formulas, `isCompatible`, system-voltage classification shared with P4). FR-FND wizard and results page, FR-CALC backup and range calculators, FR-CMP rules plus `CompatibilityRule` overrides. Compatibility UI: "Compatible chargers / BMS / controllers" on pack product pages, "Check with your battery" picker on charger/controller pages, "Frequently bought together" (FR-CAT-05). The cart mismatch banner is flagged on once P2 is present.

The **Build a custom pack with these specs** button is hidden until P4. **Talk to us** links to `/contact` until P7.

**Data model:** `CompatibilityRule`.
**Seed:** `p3-compat.ts` creates a few override rules.

**Tests**
- Unit (target ≥ 90% coverage of `battery-math`): every worked example in SPEC §6.2 and §6.4. E-scooter 1000 W / 60 km / LFP → 48 V, 1,650 Wh, 26 A. 13S NMC pack vs 54.6 V charger ✅ and vs 58.4 V LFP charger ❌ "Chemistry mismatch".
- Integration: `recommend()` against the seeded catalogue returns only products that meet voltage class, Wh and current.
- E2E `p3-finder`: complete the wizard for the vehicle and inverter paths and check the requirement summary and the top 3 results; calculators produce the expected outputs; the compatibility picker shows ✅ / ⚠️ / ❌.

**Demo script:** run the Finder as Ravi (e-scooter) and as Priya (inverter: fan, lights, TV, router for 4 h), open a recommended product and see its compatible chargers, then use the backup calculator.

**Exit criteria:** Definition of Done; `battery-math` coverage ≥ 90%.

---

### P4 — Custom Pack Builder

**Goal:** the key differentiator. Customers design a battery pack and buy it.

**Scope:** FR-PB complete: 7-step Builder, live summary, `PackVisual` SVG, the `computePack()` and price formula from §6.3 (added to `battery-math`), validation rules, standard vs non-standard classification, save, share (`/pack-builder/[shareCode]`, read-only + "Duplicate & edit"), `/account/pack-configs`. Builder lines in the cart (lead-time note, no tier discount, no COD), with **server-side price recalculation** at add-to-cart and checkout. "Customise this pack" on the product page (pre-fills the closest configuration). Finder → "Build a custom pack" pre-fill.

**Non-standard configurations:** the **Request quote** button is shown but disabled with "Available soon" until P7 (feature flag), so P4 can be accepted on its own.

**Admin:** `/admin/pack-builder` (cell options and price inputs). If P5 is not yet built, this is a single settings page under the P0 admin shell.

**Data model:** `PackConfig`, `BuilderCellOption`, `BuilderPricing`; `CartItem.packConfigId`, `OrderItem.packConfigId`.
**Seed:** `p4-builder.ts` creates the 6 cell options and pricing inputs, plus Ravi's saved configuration.

**Tests**
- Unit: SPEC §6.3 AC (21700 NMC 13S6P 40 A ABS XT90 → 46.8 V, 30 Ah, 1,404 Wh, 40 A, ≈ 6.3 kg, price per formula); limits (S, P, S×P); current error; prismatic P > 4; standard-class edge cases (51.2 V counts as 48 V; 5,001 Wh is non-standard).
- Integration: a changed price sent from the browser is ignored when adding to the cart and at checkout (AC).
- E2E `p4-builder` (first half of SPEC E2E-2): build 13S6P → save → open the share link in a new session → duplicate → add to cart → mock checkout → the order shows the configuration summary.
- Performance check: the summary updates in under 100 ms with no layout shift (Playwright trace / CLS measurement).

**Demo script:** build a 48 V 30 Ah e-bike pack, change the cell type and watch price and weight update, switch to Smart BMS, save and share, add to cart and buy; then build a 96 V configuration and see the "Custom engineering required" badge.

**Exit criteria:** Definition of Done; the price formula is reviewed by the product owner against the illustrative cost inputs.

---

### P5 — Admin console

**Goal:** Roy staff can run the store without database access.

**Scope:** SPEC §7.1–7.4 and §7.9–7.12:
- Admin layout and global search.
- Products: list + category-aware editor + tiers + images library + documents + variant group.
- Categories; inventory (inline stock edit, low stock, CSV export). Stock going from 0 to above 0 triggers **back-in-stock notifications** (BR-STK).
- Full orders module (extends the P2 minimal screens with filters and **Mark bank transfer paid**).
- Coupons; review moderation; enquiries; customers (with a credits adjustment placeholder until P8); settings (fees, thresholds, GST per category, Roy's state); notifications log; audit log (every admin change).
- **Dashboard** (§7.10): the KPI tiles and charts that use data available at this point. Action-queue tiles for later phases show "—" until those phases are enabled.

**Data model:** no new core models (uses `AuditLog`, `Setting`); indexes for admin filters.
**Seed:** `p5-admin.ts` creates audit-log samples and a few enquiries.

**Tests**
- Unit: dashboard KPI aggregations (revenue windows, average order value), audit before/after comparison.
- Integration: product save writes an AuditLog entry; a settings change (free-shipping threshold) affects the next cart total; a stock update triggers `StockAlert` notifications once.
- E2E `p5-admin`: create a product → it appears in the storefront listing with facets; deactivate it → it disappears; create a coupon → it works at checkout; restock an out-of-stock product → the waiting user receives a notification.

**Demo script:** walk through the dashboard, edit a product's price and see the audit log entry, restock an item and show Ravi's "Back in stock" notification, change the shipping fee and see the cart update, hide a review.

**Exit criteria:** Definition of Done; all `/admin` pages are usable at 1024 px width.

---

### P6 — Business (B2B) portal

**Goal:** dealers, installers and OEMs can buy on business terms.

**Scope**
- FR-B2B-01 to 09; company state machine §5.3.
- B2B roles in auth (`B2B_BUYER`, `B2B_APPROVER`, company admin).
- Business pricing in the price engine (§4.1 `companyPct`, category overrides), shown as "Your business price".
- B2B payment methods: bank transfer and **credit terms** (§4.7); hazmat fee waived for B2B.
- Order approval states added to §5.1 (`PENDING_APPROVAL`, with stock reserved).
- `CompanyLedger`; admin companies module (§7.6: approve with terms, reject, suspend, record payment).
- Dealer application form; documents library; quick order (rows + CSV paste); members and invites.
- Notifications for company and approval events.

**Data model:** `Company`, `CompanyMember`, `CategoryDiscount`, `CompanyLedger`, pending-invite table; `Order.companyId`, `approvedById`, `approvedAt`.
**Seed:** `p6-b2b.ts` creates GreenSun Installers (Arjun, approved, 8%, ₹5 L limit, ₹1.2 L outstanding), Volt Motors (Meera, approved, approver, 1 order in PENDING_APPROVAL), NewCo Mobility (PENDING), placeholder document PDFs and 3 case studies.

**Tests**
- Unit: business price = retail × tier × company (with a category override); credit availability; approval-threshold rule (approvers skip approval); GSTIN and PAN validation patterns.
- Integration: credit-terms order updates `creditUsed` and the ledger atomically; rejecting a PENDING_APPROVAL order releases stock; suspending a company disables credit terms.
- E2E `p6-b2b`: NewCo registers → admin approves with 10% → NewCo sees business prices. Arjun quick-orders 3 SKUs from CSV → pays on credit terms → ledger updated → admin records a payment. A Volt buyer places an order over the threshold → Meera approves → the order is confirmed.

**Demo script:** the three flows above, plus inviting a member and toggling the approver role.

**Exit criteria:** Definition of Done; retail customers' prices are unchanged (regression check from P2).

---

### P7 — Quotes (RFQ)

**Goal:** bulk and custom requirements are handled online from request to order.

**Scope:**
- FR-RFQ-01 to 05; quote state machine §5.2, including expiry checked when the quote is read.
- Entry points: product page "Request bulk quote", cart "Request quote for this cart" (FR-CRT-06), generic form on `/business`, Pack Builder non-standard configurations (P4's flagged button turned on), Finder "Talk to us".
- Customer quote pages; admin quote queue and quote builder (§7.5); message thread; quote PDF.
- **Accept → order** at quoted prices, using the normal payment step. If P6 is present, credit terms can be used.
- Dashboard queue tile "Quotes awaiting reply" turned on.
- Quote notifications (§8), including "expiring in 3 days", checked when the quote is read.

**Data model:** `Quote`, `QuoteItem`, `QuoteMessage`; `Order.quoteId`.
**Seed:** `p7-quotes.ts` creates Arjun's QUOTED quote and Meera's SUBMITTED custom-pack quote.

**Tests**
- Unit: quote transition guards; expiry calculation; prices on quote-converted orders (no coupon, no tier/company discount).
- Integration: accept → order with the quoted prices; revision increments the version; an expired quote cannot be accepted.
- E2E `p7-rfq` (SPEC E2E-3): Meera submits a non-standard Builder pack → admin quotes with a lead time → Meera requests a revision → admin re-quotes → Meera accepts → pays on credit terms → order and ledger updated → quote PDF downloads.

**Demo script:** E2E-3 live, plus a retail customer requesting a bulk quote for 25 inverter batteries from the product page.

**Exit criteria:** Definition of Done.

---

### P8 — After-sales and green programme

**Goal:** trust after the sale, plus the circular-economy story.

**Scope**
- Serial numbers and warranty §4.9: generated on CONFIRMED, auto-registered on DELIVERED.
- FR-WAR-01 to 05, including the `/w/[serial]` QR shortcut and sample QR on product pages; warranty claim state machine §5.4.
- **Returns:** FR-ORD-04, BR-RET, returns state machine §5.6, mock refund.
- Take-back: FR-TB-01 to 04, state machine §5.5, recycling certificate PDF, live sustainability counters.
- **Green Credits** BR-CRD: earning, the checkout redemption toggle (extends the P2 checkout), refund on cancel/return, `/account/credits`, admin credits adjustment.
- Admin warranty, take-back and returns queues (§7.7, 7.8); dashboard queue tiles turned on.
- Notifications for these events.

**Data model:** `SerialUnit`, `WarrantyClaim`, `ReturnRequest`, `TakeBackRequest`, `CreditLedger`; `User.greenCreditBalance`; `Order.creditsUsed`.
**Seed:** `p8-aftersales.ts` creates serials for the seeded delivered orders, 20 `soldOffline` serials, Ravi's registered warranty and 250 credits, and Priya's SCHEDULED take-back.

**Tests**
- Unit: credits formula (min 100, ₹50/kg); 20% redemption cap; proportional credit refund on a returned line; warranty-window and one-open-claim rules; 7-day return window.
- Integration: delivery auto-registers serials; RECEIVED issues credits and a certificate in one transaction; cancelling an order with credits refunds them to the ledger.
- E2E `p8-warranty`: register an offline serial → raise a claim → admin approves with REPLACEMENT → resolved.
- E2E `p8-takeback` (SPEC E2E-4): Priya requests a pickup → admin schedules → picked up → received at 7 kg → 350 credits + certificate PDF → credits used on the next checkout (capped at 20%).
- E2E `p8-return`: return within 7 days → approved → completed → stock restored.
- Completes SPEC E2E-2: Ravi's Builder order with GREEN10 + credits.

**Demo script:** E2E-4 live, then use the credits at checkout; open `/w/RE-EV4830-000501` (sample QR link) and register it; raise a claim and resolve it as admin; show the sustainability counters changing.

**Exit criteria:** Definition of Done.

---

### P9 — Content, polish and release

**Goal:** a demo-ready prototype with a complete story.

**Scope**
- Learning hub: 8 MDX articles, related products, calculator links (§6.11).
- Home page with all intend.md §6.1 sections, driven by `content/site.json` and live counters.
- FAQ (`content/faq.json`), case studies, `/support` hub, WhatsApp placeholder button.
- DPDP demo (FR-ACC): "Download my data" and "Delete my account" (anonymises personal data).
- **Quality pass:** NFR-01 Lighthouse targets on key pages; NFR-03 accessibility audit (axe + keyboard + screen-reader spot check); NFR-06 cross-browser and 360 px mobile check; NFR-07 database size check.
- Structured data validated; `noindex` on the prototype deployment.
- Full regression: **all end-to-end tests P0–P8** plus SPEC E2E-1 to E2E-4 end to end.
- `docs/DEMO_SCRIPT.md`: one walkthrough per persona, with a reset procedure (`pnpm db:reset`).
- Final deployment to the main Vercel URL; release tag `v0.1-prototype`.

**Tests:** content pages render (snapshot); data export includes all of the user's records; account deletion anonymises the user but keeps orders; the Lighthouse CI budget is enforced.

**Demo script:** the full `DEMO_SCRIPT.md`, about 20 minutes, covering all five personas.

**Exit criteria:** SPEC §12 "Prototype done" checklist met; product owner signs off the prototype.

---

## 5. Risks to the plan

| Risk | Phase | Mitigation |
|---|---|---|
| Faceted search performance on PostgreSQL | P1 | Indexes on facet columns from the start; the catalogue is small (~55 products); measure during P1 |
| Pricing logic spread across phases (tiers → business → quotes → credits) | P2, P6, P7, P8 | One `pricing` module with a single `priceCart()` function and a test table that grows every phase |
| Scope creep in the Pack Builder | P4 | Fixed to SPEC §6.3; anything new goes to a backlog for the product owner |
| Neon's free tier sleeps between demos | All | Open the site a minute before demos; seed once per preview |
| Placeholder seed data (prices, specs, images) looks unrealistic | P1 | Product owner reviews `p1-catalog.ts` content at the end of P1 |
| Late changes to earlier phases break their sign-off | All | Regression end-to-end tests per phase run on every pull request; a phase tag allows comparison |

## 6. Decisions needed before P0 starts

1. Approve the phase order and the suggested two-developer schedule, or ask for a single-developer sequence.
2. Confirm that **P0–P4** (browse, buy, guided selling, Builder) is the minimum demo if the timeline has to be cut. P5–P9 can follow as increments.
3. Confirm who signs off each phase (product owner alone, or with a sales/operations representative for P6–P8).
