# Roy Enterprise Marketplace — Functional & Technical Specification (Prototype)

| | |
|---|---|
| **Status** | Draft v0.1 — for review |
| **Date** | 13 Dec 2026 |
| **Derived from** | [intend.md](intend.md) (what and why) · [TECH_STACK.md](TECH_STACK.md) v0.2 (how it is built) |
| **Audience** | Engineers and QA building the prototype; product owner for acceptance |

This document defines **exactly what the prototype does**: screens, data, business rules, workflows and acceptance criteria. Where it is more specific than intend.md, it is a decision made for the prototype. If this spec and intend.md disagree, intend.md wins and the spec must be corrected.

**Prototype ground rules** (from TECH_STACK.md §2):
- No external integrations. Payment, shipping, notifications, ERP/GST and CRM are **simulated in-app**.
- Fictional data only.
- One Next.js app on Vercel Hobby + Neon PostgreSQL.

**Requirement IDs** (e.g. `FR-CAT-03`) are used for traceability in tests and pull requests.

---

## 1. Users and roles

### 1.1 Roles

| Role | Description | How they get the role |
|---|---|---|
| `GUEST` | Not logged in | — |
| `CUSTOMER` | Retail buyer (personas Ravi, Priya) | Self sign-up |
| `B2B_BUYER` | Member of an approved company; can order and request quotes | Company sign-up (first user) or invited by the company admin |
| `B2B_APPROVER` | Company member who approves orders above the company's threshold | Assigned by the company admin |
| `ADMIN` | Roy Enterprise staff (all admin functions) | Seeded only |

A company has one **company admin** flag (`CompanyMember.isCompanyAdmin`). The company admin manages members and can hold the buyer and/or approver roles.

### 1.2 Permission matrix

| Capability | Guest | Customer | B2B Buyer | B2B Approver | Admin |
|---|:-:|:-:|:-:|:-:|:-:|
| Browse, search, compare, calculators, Finder, Builder (design) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Cart | ✅ (kept in browser cookie) | ✅ | ✅ | ✅ | — |
| Checkout | Sign-in required at checkout | ✅ | ✅ | ✅ | — |
| Wishlist, reviews, warranty, take-back | — | ✅ | ✅ | ✅ | — |
| Company price list / tier pricing for the company | — | — | ✅ | ✅ | — |
| Quote requests (RFQ) | Prompted to sign in | ✅ | ✅ | ✅ | — |
| Credit-terms payment | — | — | ✅ | ✅ | — |
| Approve company orders | — | — | — | ✅ | — |
| Admin console `/admin/*` | — | — | — | — | ✅ |

> **Prototype decision:** guest checkout (intend.md §5.3) is simplified to a **quick sign-up inside checkout** (name, email, password), so that orders, warranty and credits always belong to an account.

### 1.3 Demo accounts (seeded)

Password for all accounts: `Demo@1234`. The login page has a **"Try a demo account"** picker.

| Email | Role | Persona | Seeded state |
|---|---|---|---|
| `ravi@demo.roy` | CUSTOMER | EV DIYer | 2 delivered orders, 1 registered warranty, 1 saved pack configuration, 250 Green Credits |
| `priya@demo.roy` | CUSTOMER | Home owner | 1 shipped order (inverter battery), 1 take-back request (Scheduled) |
| `arjun@greensun.demo` | B2B_BUYER + company admin | Solar installer, "GreenSun Installers" | Approved company, 8% price-list discount, ₹5,00,000 credit limit, ₹1,20,000 outstanding, 1 quote in QUOTED |
| `meera@voltmotors.demo` | B2B_BUYER + B2B_APPROVER + company admin | OEM, "Volt Motors Pvt Ltd" | Approved company, 1 quote in SUBMITTED (custom pack), 1 order in PENDING_APPROVAL |
| `newco@demo.roy` | CUSTOMER | Company sign-up pending | Company "NewCo Mobility" in PENDING |
| `admin@demo.roy` | ADMIN | Roy staff | — |

---

## 2. Sitemap and routes

### 2.1 Storefront

| Route | Page | Access |
|---|---|---|
| `/` | Home | Public |
| `/shop` | All products (product listing page) | Public |
| `/shop/[category]` | Category listing (e.g. `/shop/ev-battery-packs`) | Public |
| `/applications/[application]` | Shop by application (e.g. `/applications/solar`) | Public |
| `/product/[slug]` | Product detail page (PDP) | Public |
| `/search?q=` | Search results (same layout as listing) | Public |
| `/compare` | Compare up to 4 products | Public |
| `/battery-finder` | Battery Finder wizard | Public |
| `/calculators` | Backup + range calculators | Public |
| `/pack-builder` and `/pack-builder/[configId]` | Custom Pack Builder (new / saved / shared) | Public (saving requires sign-in) |
| `/cart` | Cart | Public |
| `/checkout` | Checkout (address → delivery → payment → review) | Signed-in |
| `/checkout/payment/[orderId]` | Mock payment screen | Order owner |
| `/order/[orderNo]/confirmation` | Order confirmation | Order owner |
| `/business` | B2B landing (benefits, sign-up, dealer application) | Public |
| `/business/register` | Company registration | Signed-in |
| `/learn`, `/learn/[slug]` | Learning hub (articles in MDX) | Public |
| `/sustainability` | Sustainability + take-back information | Public |
| `/support`, `/support/faq`, `/support/track` | Support, FAQ, order tracking by order number + email | Public |
| `/about`, `/certifications`, `/contact` | Company pages; the contact form saves an enquiry for admin | Public |
| `/legal/[terms\|privacy\|shipping\|returns\|warranty\|battery-safety]` | Legal pages (placeholder text) | Public |
| `/login`, `/register`, `/forgot-password` | Auth (forgot password shows "Prototype: contact admin") | Public |

### 2.2 Account (`/account/*`, signed in)

| Route | Content |
|---|---|
| `/account` | Overview: recent orders, credits balance, open claims and quotes |
| `/account/orders`, `/account/orders/[orderNo]` | Order history and detail (tracking timeline, invoice PDF, return request, reorder) |
| `/account/quotes`, `/account/quotes/[quoteNo]` | Quotes: thread, accept / request revision / reject |
| `/account/warranty`, `/account/warranty/register`, `/account/warranty/claims/[claimNo]` | Registered products, register a serial number, claims |
| `/account/take-back`, `/account/take-back/new` | Pickup requests, recycling certificates |
| `/account/credits` | Green Credits balance and history |
| `/account/wishlist` | Wishlist |
| `/account/pack-configs` | Saved Builder configurations |
| `/account/addresses`, `/account/profile` | Addresses (with GSTIN), profile, password, notification preferences |
| `/account/notifications` | Notification centre (full list) |

### 2.3 Business portal (`/business/portal/*`, approved company members)

| Route | Content |
|---|---|
| `/business/portal` | Dashboard: credit limit / used / available, pending approvals, open quotes, recent orders |
| `/business/portal/quick-order` | Order by SKU (rows or pasted CSV) |
| `/business/portal/approvals` | Orders waiting for approval (approver) |
| `/business/portal/members` | Members and roles (company admin) |
| `/business/portal/documents` | Certificates and datasheets library + company's quote and invoice PDFs |
| `/business/portal/ledger` | Credit ledger (orders charged, payments recorded) |

### 2.4 Admin console (`/admin/*`, ADMIN)

| Route | Content |
|---|---|
| `/admin` | Dashboard (§7.10) |
| `/admin/products`, `/admin/products/new`, `/admin/products/[id]` | Product list and editor (attributes, price tiers, stock, images, flags) |
| `/admin/categories` | Categories |
| `/admin/inventory` | Stock list, low-stock filter, inline stock edit |
| `/admin/orders`, `/admin/orders/[orderNo]` | Orders; advance status; cancel; approve returns |
| `/admin/quotes`, `/admin/quotes/[quoteNo]` | Quote request queue; build and send quote |
| `/admin/companies`, `/admin/companies/[id]` | Approve / reject companies; set discount, credit limit, approval threshold; record payments |
| `/admin/warranty` | Warranty claims queue |
| `/admin/take-back` | Pickup queue |
| `/admin/coupons` | Coupons |
| `/admin/reviews` | Review moderation (hide / show) |
| `/admin/enquiries` | Contact form and dealer applications |
| `/admin/customers` | Customer list and detail (read-only + credits adjustment) |
| `/admin/pack-builder` | Builder price inputs (cell costs, BMS, casing, margin) |
| `/admin/settings` | Shipping fee, free-shipping threshold, COD limit, GST rate per category, credits rules |
| `/admin/notifications` | Log of every simulated SMS / WhatsApp / email message |
| `/admin/audit-log` | Admin change log |

---

## 3. Data model

Prisma models (summary). All models have `id` (cuid), `createdAt` and `updatedAt`. Money is stored as **integer paise** (`Int`) and shown in ₹. "?" marks an optional field.

### 3.1 Identity and companies

```
User            email (unique), passwordHash, name, phone?, role (CUSTOMER|ADMIN),
                notifyEmail/Sms/Whatsapp (bool, prefs only), greenCreditBalance (Int, ₹)
Address         userId, label, name, phone, line1, line2?, city, state, pincode, gstin?, isDefault
Company         name, gstin (unique), pan?, businessType (INSTALLER|DEALER|OEM|FLEET|OTHER),
                status (PENDING|APPROVED|REJECTED|SUSPENDED), discountPct (0–30),
                creditLimit, creditUsed, approvalThreshold (default ₹1,00,000), rejectionReason?
CompanyMember   companyId, userId (unique), isBuyer, isApprover, isCompanyAdmin
CategoryDiscount companyId, categoryId, discountPct   -- overrides Company.discountPct per category
```

### 3.2 Catalogue

```
Category        slug, name, description, icon, sortOrder, gstRatePct (default 18), parentId?
Product         slug, sku (unique), name, categoryId, variantGroup?, applications (Application[]),
                shortDescription, description (markdown), images (String[] paths),
                price (incl. GST), mrp, stock, lowStockThreshold (default 5),
                warrantyMonths, isFeatured, isNew, isHazmat, isActive, serialized (bool),
                ratingAvg, ratingCount,
                -- typed spec attributes (all optional, used depending on category)
                chemistry (NMC|LFP|LTO|LCO|LIPO)?, cellFormat (18650|21700|26650|32700|PRISMATIC|POUCH)?,
                nominalVoltage (Decimal)?, capacityAh (Decimal)?, energyWh (Int)?,
                configuration (e.g. "13S4P")?, seriesCount?, contDischargeA?, peakDischargeA?,
                cycleLife?, weightKg (Decimal)?, lengthMm?, widthMm?, heightMm?, connector?,
                bmsIncluded?, bmsType (STANDARD|SMART_BT)?, tempMinC?, tempMaxC?,
                certifications (String[]), chargerOutputV?, chargerCurrentA?, controllerMaxA?,
                motorPowerW?, documents (Json: [{label, path}])
PriceTier       productId, minQty, discountPct          -- e.g. 10→5%, 50→10%
Review          productId, userId, rating (1–5), title, body, isVerifiedBuyer, isHidden
WishlistItem    userId, productId
StockAlert      userId, productId, notifiedAt?          -- "Notify me when back in stock"
CompatibilityRule  see §6.4 (rules are mostly computed; this table holds manual overrides)
```

`Application` enum: `E_CYCLE, E_SCOOTER, E_RICKSHAW, GOLF_CART, SOLAR, INVERTER, DRONE, ROBOTICS, PORTABLE, TELECOM_UPS, MEDICAL, DIY`.

**Variants.** Products with the same `variantGroup` appear as one family on the product page. The variant selector shows the attributes that differ within the group (voltage, capacity and/or connector). Each variant is its own product with its own SKU.

### 3.3 Cart and orders

```
Cart            userId? | anonymousId (cookie), couponCode?, creditsToApply (Int)
CartItem        cartId, productId? | packConfigId?, qty
PackConfig      userId?, shareCode (unique, 8 chars), name, cellOptionId, series, parallel,
                bmsRatingA, smartBms, casing, connector, targetContA, computed (Json), unitPrice,
                isStandard
Coupon          code (unique), type (PERCENT|FLAT), value, maxDiscount?, minOrder?, validFrom,
                validTo, usageLimit?, perUserLimit (default 1), isActive, b2bOnly
CouponRedemption couponId, userId, orderId
Order           orderNo (unique, "RE-2026-000123"), userId, companyId?, status, paymentStatus,
                paymentMethod, shippingAddress (Json snapshot), billingGstin?,
                subtotal, tierDiscount, companyDiscount, couponDiscount, creditsUsed,
                shippingFee, hazmatFee, total, taxableValue, gstAmount,
                quoteId?, approvedById?, approvedAt?, cancelReason?, awbNumber?, courierName?
OrderItem       orderId, productId? | packConfigId?, name, sku, qty, unitPrice, lineTotal,
                gstRatePct, snapshot (Json)
OrderEvent      orderId, status, note?, actor (SYSTEM|USER|ADMIN), createdAt  -- tracking timeline
Payment         orderId, method, amount, status (SUCCESS|FAILED), mockRef ("PAY-xxxx"), createdAt
ReturnRequest   orderId, orderItemId, reason, status (REQUESTED|APPROVED|REJECTED|COMPLETED), adminNote?
SerialUnit      serial (unique), productId, orderItemId?, soldOffline (bool),
                registeredUserId?, registeredAt?, warrantyStart?, warrantyEnd?
PinCode         pincode, city, state, serviceable, codAllowed, hazmatAllowed, etaDays
```

### 3.4 Quotes, warranty, take-back, credits

```
Quote           quoteNo ("RFQ-000045"), userId, companyId?, status, source (FORM|PACK_BUILDER|CART),
                requirementNotes, desiredDeliveryDate?, validUntil?, totalQuoted?, version (Int)
QuoteItem       quoteId, productId? | packConfigId? | customDescription?, qty, targetPrice?,
                quotedUnitPrice?, leadTimeDays?
QuoteMessage    quoteId, authorId, isAdmin, body, createdAt
WarrantyClaim   claimNo ("WC-000012"), serialUnitId, userId, issueType (NOT_CHARGING|LOW_BACKUP|
                SWELLING|BMS_CUTOFF|PHYSICAL_DAMAGE|OTHER), description, bmsLogText?,
                status, resolution (REPLACEMENT|REPAIR|NONE)?, adminNote?
TakeBackRequest requestNo ("TB-000031"), userId, batteryType (EV_PACK|INVERTER_ESS|CELLS|
                PORTABLE|OTHER), brand?, approxWeightKg, quantity, pickupAddress (Json),
                preferredDate, status, actualWeightKg?, creditsIssued?, certificateNo?
CreditLedger    userId, amount (+/-), reason (TAKE_BACK|ORDER_REDEMPTION|ORDER_REFUND|ADMIN_ADJUST),
                refId, balanceAfter
CompanyLedger   companyId, amount (+charge / -payment), type (ORDER|PAYMENT|ADJUSTMENT),
                refId?, note?, balanceAfter
```

### 3.5 System

```
Notification    userId, type, title, body, link?, channelsSimulated (String[]), readAt?
Enquiry         type (CONTACT|DEALER|CALLBACK), name, email, phone?, company?, message, status
Setting         key (unique), value (Json)
AuditLog        actorId, action, entity, entityId, before (Json)?, after (Json)?
BuilderCellOption / BuilderPricing   see §6.3
```

---

## 4. Business rules

### 4.1 Pricing (`BR-PRC`)

1. `Product.price` is the **unit price including GST**. `mrp` ≥ price. The product page shows the price, the MRP struck through and the % off.
2. **Unit price order of evaluation:**
   `unit = price × (1 − tierPct(qty)) × (1 − companyPct(category))`, rounded to the nearest rupee.
   - `tierPct(qty)` is the highest `PriceTier.discountPct` whose `minQty ≤ qty`. Default tiers for every product: 1–9 → 0%, 10–49 → 5%, 50+ → 10% (editable per product).
   - `companyPct` applies only to members of an APPROVED company: `CategoryDiscount` if set, otherwise `Company.discountPct`.
3. Pack Builder items are priced by §6.3 and **are not** tier-discounted. Company discount does apply.
4. Quote-converted orders use `quotedUnitPrice` exactly, with no further discounts.
5. The server always recalculates prices; prices sent by the browser are ignored.

### 4.2 GST (`BR-GST`)

- GST rate comes from the category (`gstRatePct`, default **18%**, configurable in settings; to be confirmed by finance).
- Prices include GST, so for each line: `taxable = lineTotal ÷ (1 + rate)` and `gst = lineTotal − taxable`.
- Invoice: if the shipping state = Roy's state (West Bengal, configurable), the invoice shows **CGST + SGST** (half each). Otherwise it shows **IGST**.
- Invoice PDF watermark: **"PROTOTYPE – NOT A TAX INVOICE"**.

### 4.3 Shipping and serviceability (`BR-SHP`)

- On the product page, cart and checkout, the PIN code is checked against the `PinCode` table:
  - Not found or `serviceable=false` → "Sorry, we don't deliver here yet". Checkout is blocked.
  - `hazmatAllowed=false` and the cart contains an `isHazmat` product → that line shows "Cannot ship to this PIN (lithium battery restrictions)". Checkout is blocked until the line is removed.
  - Estimated delivery = today + `etaDays` (skipping Sundays).
- Shipping fee: **₹0 if subtotal after discounts ≥ ₹5,000**, otherwise **₹149**.
- Hazmat handling fee: **₹99 per order** if any line is `isHazmat` and the order is not free-shipping. Waived for B2B orders.
- All values are configurable in `/admin/settings`.

### 4.4 Coupons (`BR-CPN`)

- One coupon per order. It is checked for: active, inside the date window, `minOrder` met (on subtotal after tier/company discounts), usage limit, per-user limit, and `b2bOnly`.
- Percent coupons are capped at `maxDiscount`. The coupon is applied **after** tier/company discounts and **before** credits.
- A coupon is not allowed on quote-converted orders.
- Seeded: `GREEN10` (10%, max ₹1,000, min ₹2,000), `WELCOME200` (₹200 flat, min ₹1,500, first order only), `DIYDAY15` (15% on the Accessories category only, max ₹500), `EXPIRED50` (expired, for testing the error).

### 4.5 Green Credits (`BR-CRD`)

- 1 credit = ₹1. Credits are earned when a take-back request reaches **RECEIVED**: `credits = max(100, round(actualWeightKg × 50))`.
- Redeem at checkout: up to **20% of the order total before credits**, in whole rupees. Credits are deducted when the order is placed and refunded to the ledger if the order is cancelled.
- Every change is written to `CreditLedger`. `User.greenCreditBalance` is a cached total.

### 4.6 Stock (`BR-STK`)

- Add-to-cart and quantity changes are capped at the available stock. Out-of-stock products show **"Notify me"** instead of "Add to cart".
- Stock is **reduced when the order becomes CONFIRMED** (payment success, COD or credit-terms) or enters PENDING_APPROVAL (stock reserved).
- Stock is restored on CANCELLED, on PAYMENT_FAILED from a reserved state, and on a completed return.
- Final stock check in a database transaction at order placement. If stock ran out, show an error naming the product.
- When stock goes from 0 to above 0, create notifications for every pending `StockAlert`.
- Pack Builder items have unlimited stock and a lead time of **7 working days**.

### 4.7 Payment methods (mock) (`BR-PAY`)

| Method | Availability |
|---|---|
| UPI, Card, Net banking, Wallet | Always |
| EMI | Order total ≥ ₹3,000. The screen shows a 3 / 6 / 9 / 12-month plan at a mock 14% per year (informational) |
| Cash on Delivery | Total ≤ ₹10,000, PIN `codAllowed`, not a B2B credit order, no Builder items |
| Bank transfer (B2B) | Company members. Order stays PENDING_PAYMENT until an admin marks it paid |
| Credit terms (Net 30) | Company members when `creditLimit − creditUsed ≥ total` |

### 4.8 Numbering

`RE-YYYY-NNNNNN` (orders), `RFQ-NNNNNN`, `WC-NNNNNN`, `TB-NNNNNN`, `RC-NNNNNN` (recycling certificates), `PAY-<8 random alphanumeric>` (mock payment reference), `AWB` = `RE` + 10 digits.

### 4.9 Serial numbers and warranty (`BR-WAR`)

- Products with `serialized=true` (EV packs, ESS, portable/specialty packs, chargers) get one `SerialUnit` per unit when an order becomes CONFIRMED. Format: `<SKU>-<6 digits>`.
- When the order is DELIVERED: `warrantyStart = delivered date`, `warrantyEnd = start + product.warrantyMonths`, and the unit is **auto-registered** to the buyer.
- Seed data includes 20 `soldOffline` serials (e.g. `RE-EV4830-000501…`) that **any** signed-in user can register once, by entering the serial and a purchase date. The purchase date sets the warranty start.
- A warranty claim is allowed only when the unit is registered to the user, today ≤ `warrantyEnd`, and there is no open claim on that unit.

### 4.10 Returns (`BR-RET`)

- A return can be requested within **7 days after DELIVERED**, per line, with a reason (Dead on arrival / Wrong item / Damaged in transit).
- Builder items are not returnable. Defects in Builder items go through warranty.
- When an admin marks the return COMPLETED, stock is restored, a mock refund is recorded as a `Payment` with a negative amount, and credits used on that line are refunded proportionally.

---

## 5. Workflows (state machines)

### 5.1 Order

```mermaid
stateDiagram-v2
  [*] --> PENDING_PAYMENT: placed (online/bank transfer)
  [*] --> PENDING_APPROVAL: B2B total > approvalThreshold
  [*] --> CONFIRMED: COD / credit terms
  PENDING_APPROVAL --> PENDING_PAYMENT: approved (online)
  PENDING_APPROVAL --> CONFIRMED: approved (credit terms)
  PENDING_APPROVAL --> CANCELLED: rejected by approver
  PENDING_PAYMENT --> CONFIRMED: mock payment success / admin marks bank transfer paid
  PENDING_PAYMENT --> PAYMENT_FAILED: mock payment failure
  PAYMENT_FAILED --> CONFIRMED: retry success
  PAYMENT_FAILED --> CANCELLED: user cancels / auto after 24 h
  CONFIRMED --> PACKED: admin
  PACKED --> SHIPPED: admin (AWB generated)
  SHIPPED --> OUT_FOR_DELIVERY: admin
  OUT_FOR_DELIVERY --> DELIVERED: admin
  CONFIRMED --> CANCELLED: customer (before PACKED) / admin
  PACKED --> CANCELLED: admin
  DELIVERED --> [*]
```

- Every transition writes an `OrderEvent` (the tracking timeline) and triggers notifications (§8).
- Admin **"Advance status"** only moves the order to the next valid state. There is also a **"Simulate full delivery"** button for demos.
- The 24-hour auto-cancel runs lazily: it is checked whenever the order is read (there are no scheduled jobs on the free tier).

### 5.2 Quote (RFQ)

```mermaid
stateDiagram-v2
  [*] --> SUBMITTED: customer submits
  SUBMITTED --> QUOTED: admin sends quote (validUntil = +15 days)
  QUOTED --> REVISION_REQUESTED: customer asks for revision (message required)
  REVISION_REQUESTED --> QUOTED: admin re-quotes (version+1)
  QUOTED --> ACCEPTED: customer accepts
  ACCEPTED --> CONVERTED: order created (automatic)
  QUOTED --> REJECTED: customer rejects
  SUBMITTED --> REJECTED: admin declines (reason)
  QUOTED --> EXPIRED: today > validUntil (checked when the quote is read)
```

### 5.3 Company

`PENDING → APPROVED | REJECTED`. `APPROVED ↔ SUSPENDED`. While suspended, members can browse at retail prices but cannot use credit terms or quotes.

### 5.4 Warranty claim

`SUBMITTED → UNDER_REVIEW → APPROVED (resolution REPLACEMENT | REPAIR) → RESOLVED`, or `UNDER_REVIEW → REJECTED` (admin note required). Admin can add notes at every step, and they are visible to the customer.

### 5.5 Take-back pickup

`REQUESTED → SCHEDULED (admin sets date) → PICKED_UP → RECEIVED (admin enters actual weight → credits issued + certificate generated)`. The user can cancel while REQUESTED or SCHEDULED.

### 5.6 Returns

`REQUESTED → APPROVED → COMPLETED`, or `REQUESTED → REJECTED`.

---

## 6. Feature specifications

Each feature lists its functional requirements (FR) and acceptance criteria (AC).

### 6.1 Catalogue and discovery (`FR-CAT`, `FR-SRCH`)

| ID | Requirement |
|---|---|
| FR-CAT-01 | The header **mega-menu** lists the 9 categories (intend.md §4.1) with sub-links, plus a "Shop by application" column with icons |
| FR-CAT-02 | **Listing page:** responsive grid (1 / 2 / 3 / 4 columns at <640 / ≥640 / ≥1024 / ≥1280 px); 24 per page with "Load more"; sort by Relevance, Price ↑, Price ↓, Capacity ↓, Newest, Top rated |
| FR-CAT-03 | **Facets** (only those relevant to the products shown): Category, Application, Chemistry, Nominal voltage, Capacity (Ah range slider), Energy (Wh range), Cell format, Continuous discharge (A range), Cycle life (min), BMS included, Smart BMS, Connector, Certification, Warranty (min years), Price range, In stock only. Shows a count per option. Filters are kept in the URL query |
| FR-CAT-04 | **Product card:** image, name, up to 3 spec chips (category-specific, e.g. `48 V · 30 Ah · LFP`), rating, price + MRP, "New" / "Low stock" / "Out of stock" badges, quick-add button, compare checkbox, wishlist heart |
| FR-CAT-05 | **Product page** (intend.md §4.3): gallery; spec chips; price block with GST note; tier table ("Buy 10+ save 5%"); the company price when applicable ("Your business price"); stock status; PIN-code delivery check; variant selector; quantity stepper; buttons **Add to cart**, **Buy now**, **Request bulk quote**, **Customise this pack** (packs only, opens the Builder pre-filled with the closest configuration); tabs Overview / Specifications / Downloads / Q&A (static FAQ) / Reviews; "Frequently bought together" (up to 3 compatible items from §6.4, with "Add all"); "Compatible with" list; safety callout for hazmat items |
| FR-CAT-06 | **Compare:** a compare tray (bottom bar) holds up to 4 products. `/compare` shows a table of all attributes with differences highlighted; rows that are empty for every product are hidden |
| FR-CAT-07 | Recently viewed (last 8, stored in the browser), shown on the product page and home page |
| FR-CAT-08 | Wishlist (signed in); "Notify me" on out-of-stock products |
| FR-CAT-09 | Reviews: verified buyers (who have a DELIVERED order with that product) can review once per product. The product page shows the average, a breakdown by star, and sort by Newest / Highest / Lowest |
| FR-SRCH-01 | **Header search** with autocomplete after 2 characters (debounced 200 ms): up to 6 products + 3 categories + 2 articles |
| FR-SRCH-02 | **Spec-aware parsing** of the query: tokens like `48v`, `30ah`, `2kwh`, `lfp`/`lifepo4`, `nmc`, `18650`, `21700`, `bms`, `smart` become filters; the remaining words are matched on name, SKU and description using `pg_trgm` similarity (≥ 0.3), so small typos such as "lithum" still match |
| FR-SRCH-03 | Synonyms: `lifepo4 = lfp`, `inverter battery = INVERTER application`, `ebike/e-bike/e bike = E_CYCLE + E_SCOOTER`, `rickshaw/erickshaw = E_RICKSHAW` |
| FR-SRCH-04 | Zero results → suggestions (popular categories, Battery Finder link) and the query is logged for the admin dashboard |

**Acceptance criteria**
- AC: Searching `48v 30ah lfp` returns only products with nominal voltage 48–51.2 V, capacity ≥ 30 Ah and LFP chemistry, and those facets show as selected chips.
- AC: Applying filters and then reloading or sharing the URL restores the same results.
- AC: An out-of-stock product cannot be added to the cart, and "Notify me" creates a `StockAlert` (once per user and product).

### 6.2 Battery Finder and calculators (`FR-FND`, `FR-CALC`)

**Finder wizard** (`/battery-finder`), shown one question per step with a battery-level progress indicator:

| Step | Question | Options / input |
|---|---|---|
| 1 | What will you power? | E-cycle · E-scooter / e-bike · E-rickshaw · Golf cart · Home inverter · Solar storage · Drone · Robotics · Portable / camping · Something else (→ Builder / quote) |
| 2a (vehicles) | Motor power | 250 W · 350 W · 500 W · 750 W · 1000 W · 1500 W · 2000 W · 3000 W+ |
| 3a (vehicles) | Desired range per charge | Slider 10–150 km |
| 2b (inverter / solar) | Load to back up | Preset appliance checklist (fan 75 W, LED light 10 W, TV 100 W, fridge 200 W, router 15 W, laptop 65 W…) or a custom W value |
| 3b (inverter / solar) | Backup hours needed | Slider 1–12 h |
| 2c (drone / robotics / portable) | Voltage or cell count (S) + desired capacity | Inputs |
| 4 | Preferred chemistry | Longest life (LFP) · Lightest (NMC) · No preference |
| 5 | Budget | Slider, or no limit |

**Recommendation logic** (`battery-math` → `recommend()`):
1. Required voltage:
   - Vehicles by motor power: ≤ 350 W → 36 V; ≤ 1000 W → 48 V; ≤ 2000 W → 60 V; > 2000 W → 72 V.
   - E-rickshaw → 48 V / 51.2 V. Inverter → 12.8 V for loads ≤ 800 W, 25.6 V for ≤ 1600 W, otherwise 51.2 V. Solar → 51.2 V.
2. Required energy:
   - Vehicles: `Wh = rangeKm × consumption`, where consumption (Wh/km) is e-cycle 12, e-scooter 25, e-rickshaw 70, golf cart 90.
   - Backup: `Wh = loadW × hours ÷ (DoD × inverterEff)`, with DoD = 0.9 for LFP / 0.8 for NMC and inverterEff = 0.9.
   - Add a 10% buffer in both cases.
3. Required continuous current = `motorW ÷ V × 1.25` (vehicles) or `loadW ÷ (V × 0.9)` (backup).
4. Candidates: active products in the application whose nominal voltage falls in the same system-voltage class (±7%, the same rule as §6.3, so 51.2 V LFP matches 48 V), `energyWh ≥ required`, `contDischargeA ≥ required current`, and chemistry matches the preference. Rank by Wh closest above the requirement, then price. Budget filters the list, and products over budget are shown as "slightly over budget" if within +15%.
5. The results page shows the calculated requirement ("You need ≈ 48 V, 1,650 Wh (≈ 34 Ah), 25 A continuous"), the **top 3 matches** with "Why this?" bullet points, and two buttons: **Build a custom pack with these specs** (opens the Builder pre-filled) and **Talk to us** (quote request).
6. Nothing matches → show the custom-build and quote buttons only.

**Calculators** (`/calculators`):
- **Backup calculator:** appliance list → total W; hours; chemistry → required Wh and Ah at 12.8 / 25.6 / 51.2 V + matching products.
- **Range calculator:** vehicle type, pack voltage and Ah (or pick a product) → estimated range (min–max, ±15%).

**Acceptance criteria**
- AC: E-scooter, 1000 W, 60 km, LFP → requirement shown as 48 V / 1,650 Wh / 26 A, and every recommended product meets all three.
- AC: The formulas in `battery-math` have unit tests that match the examples in this section.

### 6.3 Custom Pack Builder (`FR-PB`)

**Steps** (left: configuration panel; right: live summary card with an animated battery visual and spec chips):

| Step | Choice |
|---|---|
| 1. Cell | Pick from `BuilderCellOption` (seeded, editable in admin) |
| 2. Configuration | Series count **S** (stepper) and parallel count **P** (stepper), or "Target voltage / capacity" mode, which auto-calculates S and P |
| 3. Current | Target continuous discharge (A); the BMS rating is chosen automatically (the smallest standard rating ≥ target), and the user can pick a higher one |
| 4. BMS | Standard or **Smart Bluetooth** (+₹1,200) |
| 5. Casing | Heat-shrink (PVC) · ABS enclosure · Aluminium enclosure |
| 6. Connector | XT60 · XT90 · Anderson SB50 · M8 bolt terminals |
| 7. Review | Full spec sheet, price, lead time → **Add to cart** (standard) / **Request quote** (non-standard) · **Save** · **Share link** |

**Seeded cell options**

| Cell option | Chemistry | Nominal V | Capacity | Max continuous | Weight | Cost / cell |
|---|---|---|---|---|---|---|
| 18650 NMC 2600 mAh | NMC | 3.6 V | 2.6 Ah | 10 A | 46 g | ₹180 |
| 18650 NMC 3200 mAh | NMC | 3.6 V | 3.2 Ah | 8 A | 48 g | ₹240 |
| 21700 NMC 5000 mAh | NMC | 3.6 V | 5.0 Ah | 15 A | 70 g | ₹320 |
| 32700 LFP 6000 mAh | LFP | 3.2 V | 6.0 Ah | 18 A | 145 g | ₹260 |
| Prismatic LFP 50 Ah | LFP | 3.2 V | 50 Ah | 50 A | 1.05 kg | ₹2,300 |
| Prismatic LFP 100 Ah | LFP | 3.2 V | 100 Ah | 100 A | 2.0 kg | ₹4,200 |

**Calculations** (`battery-math` → `computePack()`):
- `nominalV = S × cellV`; `maxV = S × (4.2 for NMC | 3.65 for LFP)`; `minV = S × (3.0 NMC | 2.5 LFP)`
- `capacityAh = P × cellAh`; `energyWh = nominalV × capacityAh`
- `maxContinuousA = min(P × cellMaxA, bmsRatingA)`
- `weightKg = S × P × cellWeight × 1.15` (enclosure and wiring overhead; 1.25 for aluminium casing)
- Estimated dimensions: cylindrical cells in a rectangular grid of size `ceil(sqrt(S×P))` plus 10 mm per side; prismatic cells in a row. Shown as an approximation.
- **Price:**
  `cells = S × P × cellCost`
  `bms = (600 + 40 × S) × ratingFactor` (30 A ×1.0, 40 A ×1.3, 60 A ×1.7, 100 A ×2.4, 150 A ×3.0) + 1,200 if smart
  `casing = heat-shrink 150 | ABS 1,200 | aluminium 2,500 + 10 × S×P`
  `connector = 80 | 150 | 350 | 120`
  `assembly = 500 + 15 × S × P`
  `unitPrice (incl. GST) = round((cells + bms + casing + connector + assembly) × (1 + margin 0.20) × 1.18, nearest ₹10)`
  All inputs are editable in `/admin/pack-builder`.

**Validation**

| Rule | Result |
|---|---|
| S between 1 and 24; P between 1 and 20; S × P ≤ 400 | Hard limit (the input cannot go beyond it) |
| Target continuous current > P × cellMaxA | Error: "Add more parallel cells or choose a higher-current cell" |
| Prismatic cells with P > 4 | Error |

**Standard vs non-standard.** A configuration is **standard** (can be added to the cart) when **all** of these hold:
- `nominalV` is within ±7% of one of 12, 24, 36, 48, 60 or 72 V (so 51.2 V LFP counts as 48 V, and 25.6 V as 24 V)
- S × P ≤ 200
- BMS rating ≤ 100 A
- energy ≤ 5,000 Wh

Otherwise the configuration is **non-standard**: the summary shows a "Custom engineering required" badge, and the main button becomes **Request quote**, which creates a quote with `source=PACK_BUILDER`.

**Save and share.** Saving (signed in) stores a `PackConfig` with an 8-character `shareCode`. `/pack-builder/[shareCode]` opens a read-only view with "Duplicate & edit".

**Acceptance criteria**
- AC: 21700 NMC, 13S6P, 40 A, standard BMS, ABS, XT90 → 46.8 V, 30 Ah, 1,404 Wh, max continuous 40 A (limited by the BMS; cells allow 90 A), ≈ 6.3 kg. Price matches the formula (unit test).
- AC: Changing any option updates the summary within 100 ms (calculated in the browser) and shows no layout shift.
- AC: Changing the price sent from the browser has no effect; the server recalculates when the item is added to the cart and at checkout.

### 6.4 Compatibility checker (`FR-CMP`)

These rules are computed in `battery-math` → `isCompatible(a, b)`:

| Pair | Compatible when |
|---|---|
| Pack ↔ Charger | Same chemistry. Charger output V = pack `maxV` (±1%) (e.g. 54.6 V for a 13S NMC pack, 58.4 V for a 16S LFP pack). Charger current ≤ 0.5 × pack Ah. A charger current < 0.1 × pack Ah earns the warning "slow charge" |
| Pack ↔ BMS (sold separately) | Same chemistry, same S count, BMS rating ≥ the pack's required continuous current |
| Pack ↔ Controller / motor kit | Controller voltage = pack nominal system voltage (36/48/60/72). Controller max A ≤ pack max continuous A |
| Cell ↔ Holder / nickel strip | Same cell format; nickel strip rated ≥ (cell max A × P) / strips |

- `CompatibilityRule` rows can force or block a pair (manual override).
- UI:
  - On a pack's product page: a "Compatible chargers / BMS / controllers" list.
  - On charger/controller product pages: "Check with your battery", a picker that shows ✅ / ⚠️ / ❌ with the reason.
  - In the cart: a warning banner if the cart contains a pack and a charger that don't match.

**Acceptance criteria**
- AC: A 48 V 13S NMC 30 Ah pack lists the 54.6 V 5 A charger as compatible, and the 58.4 V LFP charger as incompatible with the reason "Chemistry mismatch".

### 6.5 Cart and checkout (`FR-CRT`, `FR-CHK`)

| ID | Requirement |
|---|---|
| FR-CRT-01 | Mini-cart drawer opens on add-to-cart, with a battery-fill "charging" animation (disabled with `prefers-reduced-motion`) |
| FR-CRT-02 | Cart page: lines with image, name, key specs (Builder lines show the configuration summary and a "Built to order · ships in 7 working days" note), quantity stepper (capped by stock), line price showing the tier discount applied, remove, move to wishlist |
| FR-CRT-03 | Upsell hint: "Add 6 more to unlock 5% bulk discount" when close to the next tier |
| FR-CRT-04 | Order summary: subtotal, tier savings, business discount, coupon, Green Credits (toggle + amount), shipping, hazmat fee, total, "includes GST ₹x" |
| FR-CRT-05 | A guest's browser cart is merged into the account cart on sign-in (quantities added together, capped by stock) |
| FR-CRT-06 | "Request quote for this cart" button (signed in): creates a quote (`source=CART`) with all lines |
| FR-CHK-01 | Steps: **1 Address** (choose or add; optional GSTIN validated with regex `^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$`) → **2 Delivery** (serviceability result, estimated delivery date per line) → **3 Payment method** (§4.7) → **4 Review & place order** |
| FR-CHK-02 | The progress indicator is the battery-level motif (25 / 50 / 75 / 100%) |
| FR-CHK-03 | Placing the order runs in one database transaction: final price recalculation, stock check and update (§4.6), coupon and credits redemption, order and event creation, company credit update |
| FR-CHK-04 | Online methods → redirect to the **mock payment screen** (`/checkout/payment/[orderId]`), which shows the amount, a method-specific fake form (UPI ID / card number / bank picker / EMI plan) and two buttons: **Simulate success** and **Simulate failure**. A banner says: "Prototype — no real payment is processed" |
| FR-CHK-05 | Payment success → CONFIRMED + a `Payment` record + confirmation page. Failure → PAYMENT_FAILED + a retry page (try again / change method / cancel order) |
| FR-CHK-06 | Confirmation page: order number, summary, estimated delivery, next steps (register warranty, track order), "Recycle your old battery and earn credits" banner |

**Acceptance criteria**
- AC: A ₹4,800 cart without a coupon pays ₹149 shipping (+ ₹99 hazmat if applicable). The same cart at ₹5,000+ ships free.
- AC: Two users each buying the last unit at the same time: only one order succeeds, and the other sees an out-of-stock error.
- AC: A failed payment does not reduce stock, and retrying with success confirms the same order number.

### 6.6 Orders, tracking and returns (`FR-ORD`)

| ID | Requirement |
|---|---|
| FR-ORD-01 | Order list (number, date, item count, total, status chip) and order detail: items, address, payment, price breakdown, **tracking timeline** (from `OrderEvent`), mock courier name ("RoyExpress (simulated)") + AWB |
| FR-ORD-02 | Invoice PDF download once CONFIRMED (§4.2 layout: seller details, buyer + GSTIN, HSN code 8507, taxable value, CGST/SGST or IGST, total in words) |
| FR-ORD-03 | Cancel the order (customer) while CONFIRMED and not yet PACKED, with a reason. Mock refund recorded; credits and coupon usage restored |
| FR-ORD-04 | Return request per line (§4.10) |
| FR-ORD-05 | **Reorder:** adds all available lines to the cart at current prices |
| FR-ORD-06 | `/support/track`: order number + email → read-only timeline without signing in |

### 6.7 Warranty (`FR-WAR`)

| ID | Requirement |
|---|---|
| FR-WAR-01 | `/account/warranty` lists registered units: product, serial, start and end dates, a "days remaining" bar, and a "Raise claim" button |
| FR-WAR-02 | Registration form: serial number + purchase date. Error messages: "Serial not found", "Already registered", "Purchase date cannot be in the future". Units from the user's own orders are registered automatically on delivery (§4.9) |
| FR-WAR-03 | **QR shortcut:** `/w/[serial]` opens the registration form with the serial pre-filled (demonstrates the QR on the battery label; the product page shows a sample QR image) |
| FR-WAR-04 | Claim form: issue type, description (min 30 characters), optional BMS log (pasted text). Photo upload is out of scope for the prototype (free-tier storage). The form shows the text "Photos would be requested here in production" |
| FR-WAR-05 | Claim detail: status timeline, admin notes, resolution |

### 6.8 Take-back and Green Credits (`FR-TB`)

| ID | Requirement |
|---|---|
| FR-TB-01 | `/sustainability` explains the programme (how it works in 4 steps, what is accepted, credit rate) and shows **live counters** from the database: batteries recycled, kg collected, estimated CO₂ avoided (kg × 1.5, illustrative), credits issued |
| FR-TB-02 | Request form: battery type, brand (optional), quantity, approximate weight, pickup address (must be a serviceable PIN code), preferred date (≥ tomorrow, excluding Sundays), and a safety declaration checkbox ("battery is not leaking, swollen or burnt; if it is, contact us") |
| FR-TB-03 | Request list with status. When RECEIVED: credits issued + **recycling certificate PDF** (certificate number, user name, weight, date, "Processed per Battery Waste Management Rules, 2022 – prototype") |
| FR-TB-04 | `/account/credits`: balance plus ledger (date, reason, ±amount, balance after) |

### 6.9 Business (B2B) portal (`FR-B2B`)

| ID | Requirement |
|---|---|
| FR-B2B-01 | `/business` landing: benefits (factory pricing, credit terms, dedicated quotes, documents), a pricing-tier explainer, a **Register your business** button and a **Become a dealer** form (saved as an `Enquiry`) |
| FR-B2B-02 | Company registration (signed-in user): company name, GSTIN (regex + unique), PAN (optional, regex `^[A-Z]{5}\d{4}[A-Z]$`), business type, expected monthly volume, address. The company is created as PENDING and the user becomes its company admin. A banner shows "Under review" until approved |
| FR-B2B-03 | Admin approval sets the discount %, category overrides, credit limit and approval threshold. Approval notifies the user and enables the portal |
| FR-B2B-04 | Approved members see **"Your business price"** on product cards and product pages (retail price struck through) |
| FR-B2B-05 | **Quick order:** up to 50 rows of SKU + quantity with SKU autocomplete, or paste CSV `sku,qty`. Each row is validated (unknown SKU / inactive / not enough stock) → **Add valid rows to cart** |
| FR-B2B-06 | **Members** (company admin): invite by email. If the user exists they are linked; otherwise a pending invite is created that links on sign-up with that email. The company admin can toggle buyer/approver roles and remove members |
| FR-B2B-07 | **Approvals:** an order whose total > `approvalThreshold`, placed by a member who is not an approver, goes to PENDING_APPROVAL and approvers are notified. An approver can approve (→ payment or CONFIRMED for credit terms) or reject (reason). Approvers' own orders skip approval |
| FR-B2B-08 | **Credit terms:** shows limit / used / available. Placing a credit order adds a `CompanyLedger` ORDER entry and increases `creditUsed`. Admin "Record payment" reduces it. The ledger page lists entries, and invoices are due 30 days after DELIVERED (shown as "Due in X days" / "Overdue") |
| FR-B2B-09 | **Documents library:** product datasheets and certificates (static PDFs in `/public/docs`, placeholder content) filtered by category, plus the company's own quote and invoice PDFs |

### 6.10 Quotes / RFQ (`FR-RFQ`)

| ID | Requirement |
|---|---|
| FR-RFQ-01 | Entry points: product page "Request bulk quote" (product + quantity pre-filled), cart "Request quote for this cart", Builder (non-standard or by choice), and a generic form at `/business` (free-text items) |
| FR-RFQ-02 | Form: items (product / configuration / custom description, quantity, optional target price), requirement notes, desired delivery date, optional "NDA required" checkbox (just a flag) |
| FR-RFQ-03 | Quote detail (customer): items with quoted unit prices, lead times, total, valid-until date, **message thread**, and buttons **Accept**, **Request revision** and **Reject**. A quote PDF can be downloaded once QUOTED |
| FR-RFQ-04 | **Accept** → creates an order with `quoteId`, quoted prices and the user's default address (editable at checkout). The order then goes through the normal payment step (or credit terms) |
| FR-RFQ-05 | Admin quote builder: per line, set unit price (the system suggests the current computed price and shows margin vs Builder cost for Builder lines), lead time, validity days (default 15) and a message → **Send quote** |

### 6.11 Content and trust (`FR-CNT`)

- **Learning hub:** MDX articles in `/content/learn` with frontmatter (title, summary, cover, tags, readingTime, relatedProductSlugs). Seed **8 articles**:
  1. LFP vs NMC: which chemistry is right for you?
  2. How to size an inverter battery
  3. Choosing a battery for your e-bike conversion
  4. Understanding BMS: protection, balancing and smart features
  5. Safe charging and storage of lithium batteries
  6. DIY pack building 101: series, parallel and spot welding
  7. What C-rate means and why it matters
  8. Why recycle lithium batteries? (take-back programme)
- Each article page shows related products and links to the calculators.
- **Home page** sections exactly as in intend.md §6.1. The banner text, hero copy and counters come from a `content/site.json` file (and the counters from the database).
- **FAQ** with categories (Orders, Shipping, Warranty, Business, Safety, Take-back), shown as an accordion. Content from `content/faq.json`.
- **Case studies:** 3 static case studies on the `/business` page.
- **Contact / callback forms** → `Enquiry` + confirmation message. WhatsApp chat is a static floating button showing the "Prototype — WhatsApp not connected" tooltip.

### 6.12 Account (`FR-ACC`)

- Registration: name, email, password (≥ 8 characters, 1 number), phone (optional, 10-digit Indian mobile regex `^[6-9]\d{9}$`), and a marketing-consent checkbox (unchecked by default).
- Profile editing, password change, notification preferences (stored only).
- **Data rights (DPDP demo):** "Download my data" (JSON export of the user's records) and "Delete my account" (anonymises personal data; orders are kept with the name and email anonymised).

### 6.13 Notifications (`FR-NTF`)

- A bell icon in the header shows the unread count, a dropdown of the latest 8, and "Mark all read".
- Each notification lists the channels it would have used in production (`channelsSimulated`: e.g. `["EMAIL","SMS","WHATSAPP"]`, based on the user's preferences) and is also logged for `/admin/notifications`.

---

## 7. Admin console specifications

| # | Area | Requirements |
|---|---|---|
| 7.1 | Layout | Sidebar navigation, top bar with search (orders / products / customers by number, SKU or email), dark-green sidebar. Desktop-first; usable at tablet width |
| 7.2 | Products | Table with search, category filter, active/inactive, stock and price columns, bulk activate/deactivate. Editor: general info, category-aware **spec attribute form** (only relevant fields), price/MRP, tier rows, stock, flags (featured, new, hazmat, serialized), warranty months, images (pick from `/public/products` library), documents, variant group. Each save is written to the AuditLog |
| 7.3 | Inventory | Inline stock editing, low-stock filter (stock ≤ threshold), CSV export |
| 7.4 | Orders | Filters by status, date, B2B/retail, payment method. Detail page: **Advance status**, **Simulate full delivery**, Cancel (reason), **Mark bank transfer paid**, approve/reject/complete returns, view events and payments |
| 7.5 | Quotes | Queue by status with age ("submitted 2 days ago"); quote builder (FR-RFQ-05); message thread |
| 7.6 | Companies | Pending queue; approve (with the commercial terms form) / reject (reason) / suspend; record payment; view the ledger and members |
| 7.7 | Warranty | Claims queue; status actions with notes; unit lookup by serial |
| 7.8 | Take-back | Queue; schedule (date), mark picked up, **receive** (actual weight → credits + certificate) |
| 7.9 | Coupons, reviews, enquiries, customers, settings, Builder pricing | Standard create / read / update / delete pages. Customer detail shows orders, credits (with a manual adjustment + reason) and the company |
| 7.10 | Dashboard | KPI tiles: revenue (today / 7 days / 30 days, CONFIRMED and later), orders today, average order value, B2B share %; chart of revenue by day (30 days); orders by status (bar); **action queues**: pending companies, quotes awaiting reply, claims to review, pickups to schedule, low-stock products, bank transfers to confirm; top 5 products; top zero-result searches |
| 7.11 | Notifications log | Table of all simulated messages (user, type, channels, time) |
| 7.12 | Audit log | Table with actor, action, entity, before/after comparison |

---

## 8. Notification events

| Event | Recipient | Title (example) |
|---|---|---|
| Order placed / confirmed | Customer | "Order RE-2026-000123 confirmed" |
| Payment failed | Customer | "Payment failed — retry within 24 h" |
| Order packed / shipped / out for delivery / delivered | Customer | "Your order has been shipped (AWB RE1234567890)" |
| Order cancelled / return status change | Customer | |
| Order needs approval | Company approvers | "Order RE-… (₹1,45,000) needs your approval" |
| Order approved / rejected | Ordering buyer | |
| Quote submitted | Customer (receipt) + all admins | |
| Quote sent / revised / expiring in 3 days | Customer | |
| Quote accepted / revision requested / rejected | Admins | |
| Company approved / rejected / suspended | Company admin | |
| Warranty registered / claim status change | Customer | |
| Take-back scheduled / received (+ credits) | Customer | "You earned 350 Green Credits ♻" |
| Back in stock | Users with a `StockAlert` | |
| Credit payment recorded | Company admin | |

---

## 9. Seed data

The seed script `prisma/seed.ts` is **idempotent** (it can be re-run safely) and offers `pnpm db:reset` for demos.

### 9.1 Categories and product counts (≈ 55 products)

| Category (slug) | Count | Example products (name · key specs · price incl. GST) |
|---|---|---|
| Li-ion cells (`li-ion-cells`) | 8 | 18650 NMC 2600 mAh 10 A · ₹199 · 21700 NMC 5000 mAh 15 A · ₹349 · 32700 LFP 6000 mAh · ₹289 · Prismatic LFP 3.2 V 100 Ah · ₹4,599 · Prismatic LFP 3.2 V 280 Ah · ₹10,999 · LiPo pouch 3.7 V 10 Ah · ₹1,299 |
| EV battery packs (`ev-battery-packs`) | 12 | E-cycle 36 V 10.4 Ah NMC · ₹9,499 · E-scooter 48 V 24 Ah NMC · ₹21,999 · E-scooter 48 V (51.2 V) 30 Ah / 40 Ah LFP · ₹27,999 / ₹35,999 · 60 V 30 Ah LFP · ₹34,999 · 72 V 40 Ah LFP · ₹54,999 · E-rickshaw 51.2 V 105 Ah LFP · ₹89,999 · Golf cart 51.2 V 150 Ah · ₹1,29,999 (variant groups by Ah / connector) |
| Energy storage (`energy-storage`) | 8 | Inverter battery 12.8 V 100 Ah LFP · ₹24,999 · 25.6 V 100 Ah · ₹45,999 · Wall-mount 51.2 V 100 Ah (5.12 kWh) smart BMS · ₹1,19,999 · Rack 51.2 V 200 Ah (10 kWh) · ₹2,19,999 · Commercial ESS cabinet 30 kWh (price "on request" → quote only) |
| Specialty & portable (`specialty-portable`) | 6 | Drone pack 6S 22.2 V 16 Ah LiPo · ₹14,999 · Portable power station 1,024 Wh · ₹54,999 · Power bank 20,000 mAh · ₹1,999 · Telecom 48 V 50 Ah LFP · ₹49,999 · AGV pack 24 V 40 Ah · ₹22,999 |
| BMS & electronics (`bms-electronics`) | 7 | 13S 40 A NMC BMS · ₹1,499 · 16S 100 A LFP smart BT BMS · ₹5,499 · 4S 100 A LFP BMS · ₹1,899 · 2 A active balancer 16S · ₹2,299 · Capacity indicator meter · ₹499 |
| Chargers (`chargers`) | 6 | 42 V 2 A (10S NMC) · ₹1,199 · 54.6 V 5 A (13S NMC) · ₹2,799 · 58.4 V 10 A (16S LFP) · ₹5,499 · 14.6 V 20 A (4S LFP) · ₹3,999 · 84 V 5 A (20S NMC) · ₹3,499 · 87.6 V 10 A (24S LFP) · ₹6,999 |
| EV components (`ev-components`) | 4 | 48 V 1000 W BLDC hub motor kit · ₹11,999 · 48 V 30 A controller · ₹2,999 · 72 V 50 A controller · ₹5,499 · Throttle + display set · ₹1,499 |
| Accessories & DIY (`accessories-diy`) | 8 | Pure nickel strip 0.15 × 8 mm (1 kg) · ₹1,299 · 18650 holder 2P (50 pcs) · ₹299 · 21700 holder (50 pcs) · ₹349 · Fish paper rings (100) · ₹149 · XT90 pair (5) · ₹399 · Anderson SB50 · ₹349 · PVC heat-shrink 250 mm (1 m) · ₹199 · Silicone wire 8 AWG (2 m) · ₹449 |
| Refurbished (`refurbished`) | 0 | Category hidden (Phase 2) |

Every product has a realistic specification, 1–3 images (green-themed renders or illustrations created for the prototype), certifications (e.g. `BIS IS 16046`, `UN 38.3`, `IEC 62133`, `AIS-156` for EV packs), warranty (cells 6 months, chargers/BMS 1 year, EV packs 2–3 years, ESS 5 years) and stock between 0 and 200. At least 3 products are out of stock and 4 are low stock.

### 9.2 Other seed data

- Price tiers: defaults on all products; Builder items excluded.
- Reviews: about 80 reviews across 25 products.
- PIN codes: about 40 entries covering metro cities (Mumbai 400001, Delhi 110001, Bengaluru 560001, Chennai 600001, Kolkata 700001, Pune 411001, Hyderabad 500001…), plus demo edge cases:
  - `799001` — not serviceable
  - `744101` — serviceable but `hazmatAllowed=false`
  - `190001` — COD not allowed
- Coupons (§4.4), Builder cell options and pricing (§6.3), compatibility overrides (a few).
- Demo users, companies, orders, quotes, claims, take-back requests and credits (§1.3), plus about 30 historical orders spread over the last 30 days so the admin dashboard charts have data.
- `soldOffline` serials (§4.9).

---

## 10. UI specification

### 10.1 Design tokens (from intend.md §7.2)

These are defined as CSS variables and exposed through the Tailwind theme.

```
--primary-700  #14532D   Forest     (header, footer, headings)
--primary-600  #15803D   Emerald    (primary buttons, links)
--primary-500  #22C55E   Leaf       (success, charge indicators)
--primary-100  #DCFCE7   Mint       (section backgrounds, chips)
--accent       #A3E635   Lime Volt  (badges, battery bars – sparingly)
--neutral-900  #111827   Graphite   (body text)
--neutral-500  #6B7280   Slate      (secondary text)
--neutral-50   #F8FAF7   Off-white  (page background)
--warning      #F59E0B   --danger #DC2626
radius: 8px (inputs, chips) · 12px (cards) · 9999px (pills)
shadow: 0 1px 2px rgb(20 83 45 / .06), 0 4px 16px rgb(20 83 45 / .06)
font: Manrope 600/700 (headings), Inter 400/500/600 (body), tabular-nums for numbers
```

- **Contrast rule:** body text on Mint or Off-white backgrounds uses Graphite or Forest. White text appears only on Emerald (#15803D) or darker. Lime Volt is never used as a text colour on light backgrounds.

### 10.2 Signature components

| Component | Description |
|---|---|
| `BatteryLevel` | A horizontal battery outline with segmented fill (0–100%). Used for the checkout steps, Finder progress, stock level ("Only 4 left" = low fill, amber) and warranty time remaining |
| `SpecChip` | Mint pill with an icon + value (`⚡ 48 V`, `🔋 30 Ah`, `🧪 LFP`, `🔁 2000 cycles`, `🛡 3 yr`); uses Lucide icons, not emoji |
| `PriceBlock` | Price, MRP struck through, % off, GST note, business price, tier hint |
| `ProductCard`, `CompareTray`, `PinCodeChecker`, `StatusTimeline`, `StatusChip` (colour per status), `EmptyState` (illustration + call to action), `KpiTile` | |
| `PackVisual` | An SVG grid of cells showing S × P that redraws as the configuration changes, with a subtle charging animation |
| `PrototypeBanner` | A slim footer note on every page: "Prototype — demo data, no real payments or deliveries" |

### 10.3 Layout and behaviour

- Max content width 1280 px; 16 px side padding on mobile, 24 px on desktop.
- Sticky header (logo, search, menu, account, notifications, cart); on mobile it collapses into a hamburger menu and a search icon.
- Mobile product page: sticky bottom bar with the price and Add to cart.
- Loading: skeleton placeholders for listing pages and product pages; button spinners; optimistic cart updates.
- Toast messages for actions (added to cart, saved, copied link).
- Forms: inline validation, required fields marked, errors announced to screen readers.
- Images: the `next/image` component with a fixed aspect ratio (1:1 for cards).
- **Theme:** light theme only for the prototype (dark mode is Phase 2 per intend.md §7.2).

---

## 11. Non-functional requirements (prototype)

| ID | Requirement |
|---|---|
| NFR-01 | Lighthouse (mobile) on home, listing and product pages: Performance ≥ 85, Accessibility ≥ 95, SEO ≥ 95, Best practices ≥ 95 |
| NFR-02 | Product, listing and article pages are server-rendered with metadata, Open Graph tags and `Product` / `Offer` / `AggregateRating` structured data. Sitemap at `/sitemap.xml` and `robots.txt` (with `noindex` on the prototype deployment) |
| NFR-03 | WCAG 2.1 AA: keyboard reachable, visible focus ring (Emerald), labels on all inputs, 4.5:1 contrast |
| NFR-04 | Security: passwords hashed with argon2/bcrypt; every server action checks the session + role; Zod validation; prices and stock calculated on the server; admin routes protected by middleware; secrets only in Vercel environment variables |
| NFR-05 | Data consistency: order placement, approval, return completion, take-back receipt and credit redemption each run in one database transaction |
| NFR-06 | Works on the latest Chrome, Edge, Safari and Firefox, and on mobile at 360 px width and up |
| NFR-07 | Free-tier fit: the database stays under 200 MB; no scheduled jobs (time-based rules are applied when the record is read); no file uploads |

---

## 12. Testing and acceptance

| Level | Scope |
|---|---|
| Unit (Vitest) | `battery-math` (pack, finder, calculators, compatibility) using every worked example in this spec; pricing (§4.1–4.5); state-machine transition guards (§5) |
| Integration (Vitest + test database) | Order placement transaction, stock race (FR-CHK AC), quote → order, take-back → credits, company approval → pricing |
| End to end (Playwright) | **E2E-1** Guest searches "48v lfp" → filters → product page → adds to cart → signs up in checkout → mock UPI success → confirmation → admin simulates delivery → warranty auto-registered. **E2E-2** Ravi builds a 13S6P pack → adds to cart → applies GREEN10 + credits → payment failure → retry success. **E2E-3** Meera submits a non-standard Builder quote → admin quotes → Meera accepts → credit-terms order → ledger updated. **E2E-4** Priya requests a take-back → admin schedules and receives it → credits + certificate visible |
| Manual demo script | One walkthrough per persona (intend.md §3), kept in `docs/DEMO_SCRIPT.md` (to be written at the end of the build) |

**Prototype done** when all of the following are true:
- Every FR in §6 is implemented or explicitly deferred.
- All acceptance criteria and the 4 end-to-end tests pass.
- NFR-01 scores are met.
- Seed data loads on a fresh Neon database.
- The app is deployed to Vercel.

---

## 13. Build milestones

| # | Milestone | Contents |
|---|---|---|
| M0 | Foundation | Next.js app, Tailwind tokens, shadcn/ui, Prisma + Neon, Auth.js with roles, layout (header, footer, prototype banner), CI lint/type-check, Vercel deployment |
| M1 | Catalogue | Data model, seed products, listing page with facets, product page, search, compare, wishlist, reviews |
| M2 | Cart and checkout | Cart, pricing engine, PIN-code check, coupons, mock payment, orders, invoice PDF, account orders |
| M3 | Guided selling | `battery-math`, Finder, calculators, Pack Builder, compatibility |
| M4 | Admin core | Dashboard, products, inventory, orders (advance status), settings, notifications log, audit log |
| M5 | B2B | Company registration and approval, business pricing, quick order, members, approvals, credit terms, ledger, documents |
| M6 | Quotes | Quote request entry points, admin quote builder, thread, accept → order, PDFs |
| M7 | After-sales and green | Serial numbers, warranty registration and claims, returns, take-back, credits, certificates, sustainability page |
| M8 | Content and polish | Learning hub MDX, FAQ, home page sections, case studies, accessibility/performance pass, end-to-end tests, demo script |

---

## 14. Assumptions and open points

| # | Assumption / question | Default used in this spec |
|---|---|---|
| A1 | GST rate for all battery categories | 18% (configurable). Finance to confirm |
| A2 | Roy's state for CGST/SGST vs IGST | West Bengal (configurable) |
| A3 | Illustrative prices and specs in seed data | Placeholder values. Product team to supply the real catalogue when available |
| A4 | Product images | Prototype illustrations / renders; to be replaced with real photos |
| A5 | Guest checkout simplified to sign-up in checkout | Confirm with the product owner |
| A6 | Photo upload for warranty claims omitted (free-tier storage) | Text-only in the prototype |
| A7 | Warranty periods per category (§9.1) | To be confirmed against Roy's actual warranty policy |
| A8 | Green Credit rate (₹50/kg, min ₹100, max 20% redemption) | Illustrative; business to confirm |
