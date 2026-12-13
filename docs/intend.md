# Roy Enterprise Marketplace — Product Intent

| | |
|---|---|
| **Document owner** | Product Owner, Roy Enterprise Digital |
| **Status** | Draft v0.1 — for stakeholder review |
| **Date** | 13 Dec 2026 |
| **Audience** | Leadership, design, engineering, operations, sales |

---

## 1. Background

Roy Enterprise manufactures lithium-ion batteries: cells, assembled packs and related power electronics. Today, most sales go through distributors, phone or WhatsApp enquiries and offline quotations. That means:

- Customers can't see live pricing, stock or full technical specs.
- Custom-pack and bulk (B2B) enquiries are tracked by hand, so follow-up is slow.
- We have no direct relationship with hobbyists, EV converters, solar installers or small OEMs, who increasingly buy online.

The **Roy Enterprise Marketplace** is a web application for discovering, configuring, quoting and buying Roy Enterprise batteries and related products. It serves retail (B2C) and business (B2B) buyers on one platform.

## 2. Vision

> *"Clean energy, made simple to buy."*
> The most trusted place in India to buy lithium-ion power. Every product comes with clear specs, honest pricing, certified safety and responsible end-of-life recycling.

### 2.1 Goals and success metrics (first 12 months after launch)

| Goal | Metric | Target |
|---|---|---|
| Grow direct revenue | Share of revenue from the online channel | ≥ 20% |
| Speed up B2B sales | Average time from enquiry to quote | < 24 hrs (today ~3–5 days) |
| Reduce pre-sales calls | Share of orders placed with no human contact | ≥ 60% |
| Build trust | Average product rating / return rate | ≥ 4.3★ / < 3% |
| Circular economy | Share of batteries sold that come back through the take-back programme | ≥ 10% |
| Performance | Largest Contentful Paint (LCP) on mobile 4G | < 2.5 s |

### 2.2 Out of scope for v1

- Third-party sellers. v1 sells **Roy Enterprise products only** (a single-vendor marketplace). The architecture should still allow a multi-vendor model later (see §11).
- International shipping. v1 ships within India only.
- Native mobile apps. v1 is a responsive web app / PWA.

---

## 3. Target users and personas

| Persona | Who they are | What they need | Key features |
|---|---|---|---|
| **Ravi — EV DIYer / hobbyist** | Builds e-bikes or converts scooters; technically curious | Exact specs, compatible BMS and charger, fair price | Spec filters, compatibility checker, bundles, tutorials |
| **Priya — Home owner** | Wants an inverter / solar backup battery | Simple guidance ("how many hours of backup?"), warranty, installation | Backup calculator, installation booking, EMI |
| **Arjun — Solar installer / dealer** | Buys 10–200 units a month | Tiered pricing, GST invoices, credit terms, fast dispatch | B2B account, bulk pricing, quick re-order, credit line |
| **Meera — OEM procurement manager** | Sources custom packs for e-rickshaws, drones, medical devices | Custom configuration, samples, certifications, NDAs | Custom Pack Builder, RFQ workflow, document vault |
| **Roy Ops / Admin** | Internal staff | Manage catalogue, orders, quotes, warranty and returns | Admin console, dashboards |

---

## 4. Product catalogue

The catalogue is grouped into **categories**, each with **filterable technical attributes**.

### 4.1 Categories

1. **Li-ion cells**
   - Cylindrical: 18650, 21700, 26650, 32700
   - Prismatic LiFePO4 (e.g. 3.2 V 50 Ah / 100 Ah / 280 Ah)
   - Pouch / LiPo
2. **EV battery packs**
   - E-cycle packs (24 V / 36 V / 48 V)
   - E-scooter / e-bike packs (48 V / 60 V / 72 V)
   - E-rickshaw / L3–L5 packs (48 V / 51.2 V, 100–200 Ah)
   - Golf cart and utility vehicle packs
3. **Energy storage (ESS)**
   - Inverter / home backup batteries (12.8 V / 25.6 V / 51.2 V)
   - Solar storage, wall-mount and rack-mount (5 kWh – 15 kWh)
   - Commercial ESS cabinets (on enquiry)
4. **Specialty and portable**
   - Drone / UAV packs
   - Power banks and portable power stations
   - Battery packs for medical, telecom and UPS use
   - Robotics and AGV packs
5. **Battery management and electronics**
   - BMS boards (common-port / separate-port, smart Bluetooth BMS)
   - Active balancers
   - Battery capacity indicators and meters
6. **Chargers**
   - Li-ion / LiFePO4 chargers by voltage and current (2 A – 20 A)
   - Fast chargers and smart chargers
7. **EV components** *(cross-sell)*
   - BLDC hub motors, controllers, throttles, conversion kits
8. **Accessories and DIY supplies**
   - Nickel strips, cell holders, spacers, fish paper, heat-shrink sleeves, connectors (XT60/XT90/Anderson), wires, enclosures
9. **Refurbished / second-life** *(phase 2)*
   - Graded and tested second-life packs at lower prices

### 4.2 Product attributes (searchable and filterable)

| Attribute | Example values |
|---|---|
| Chemistry | NMC, LiFePO4 (LFP), LTO, LCO |
| Nominal voltage | 3.2 V, 3.7 V, 12.8 V, 24 V, 36 V, 48 V, 51.2 V, 60 V, 72 V |
| Capacity | mAh (cells) / Ah (packs) / kWh (ESS) |
| Configuration | e.g. 13S4P, 16S1P |
| Continuous / peak discharge | 20 A / 40 A, 1C / 2C |
| Cycle life | 800 / 2000 / 4000+ cycles @ 80% DoD |
| Form factor and dimensions | L × W × H (mm), weight (kg) |
| Connector / terminal | Anderson SB50, XT90, M8 bolt |
| BMS included | Yes / No, Smart (Bluetooth) |
| Operating temperature | −20 °C to 60 °C |
| Certifications | BIS (IS 16046), UN 38.3, IEC 62133, AIS-156 (EV), CE |
| Warranty | 1 / 2 / 3 / 5 years |
| Application | E-bike, e-rickshaw, solar, inverter, drone, robotics |

### 4.3 Product detail page (PDP)

- Image gallery (studio shots, scale reference, 360° view where available) and an optional short video
- **Key spec chips** above the fold (voltage · capacity · chemistry · cycles · warranty)
- Price incl. GST, MRP strikethrough, **tiered bulk-price table** (1–9 / 10–49 / 50+)
- Live stock and estimated delivery date by PIN code
- Variant selector (voltage / capacity / connector)
- "Frequently bought together" (pack + charger + BMS)
- Tabs: Overview · Full specifications · Downloads (datasheet, MSDS, test report, certificates) · Q&A · Reviews
- Compatibility notes ("Works with 48 V 250–1000 W controllers")
- Safety and handling guide
- Buttons: **Add to cart** · **Buy now** · **Request bulk quote** · **Customise this pack**

---

## 5. Core features

### 5.1 Discovery
- Mega-menu by **category** and by **application** ("Shop by use": E-bike, Solar, Inverter, Drone…)
- Instant search with autocomplete, typo tolerance and spec-aware queries (e.g. "48v 30ah lfp")
- Faceted filters (all §4.2 attributes), sort by price / popularity / capacity / newest
- **Compare** up to 4 products side by side
- Recently viewed, wishlist, "notify me when back in stock"

### 5.2 Guided selling tools (key differentiators)
1. **Battery Finder wizard.** The user answers 3–5 questions (vehicle/application, motor wattage, desired range or backup hours, budget) and gets recommended products.
2. **Backup / range calculator.** For example, load in watts × hours ⇒ required kWh, or motor W + target km ⇒ required Ah.
3. **Custom Pack Builder.**
   - Choose cell type → series/parallel configuration → BMS rating → connector → casing (ABS / metal / heat-shrink) → optional Bluetooth BMS
   - Live calculation of voltage, capacity, energy (Wh), weight, dimensions and **indicative price**
   - Submit as an order (standard configurations) or as an **RFQ** (non-standard)
   - Save and share the configuration
4. **Compatibility checker.** Shows whether a selected charger, BMS or controller matches the pack's voltage and current.

### 5.3 Cart, checkout and payments
- Guest checkout plus account checkout
- PIN-code serviceability check (lithium batteries are hazardous goods, so some courier lanes are restricted)
- Payments: UPI, cards, net banking, wallets, **EMI**, Cash on Delivery (below a value threshold), **B2B: bank transfer / credit terms**
- Collect a GSTIN at checkout so the invoice lets the buyer claim input tax credit
- Coupons, bundle discounts, automatic tier pricing
- Order summary showing GST breakup and shipping (hazardous-goods surcharge if any)

### 5.4 Orders and after-sales
- Order tracking with courier integration
- Downloadable GST invoice
- **Warranty registration** via serial number / QR code on the battery
- **Warranty claim / RMA** flow: upload photos and BMS logs, track claim status
- Returns (7-day DOA policy) and replacements
- **Battery take-back and recycling programme:** the customer requests a pickup of the old battery, receives "Green Credits" redeemable on the next purchase, and gets a recycling certificate (supports compliance with the Battery Waste Management Rules, 2022)

### 5.5 Business (B2B) portal
- Business account sign-up with GST / KYC verification
- Customer-specific price lists and volume slabs
- **RFQ / quotation workflow**: request → Roy sales responds → negotiate → convert to order
- Quick order by SKU / CSV upload, re-order from history
- Credit limit, outstanding balance and payment due dates
- Multiple users per company with roles (buyer, approver, accounts)
- Document vault: certificates, test reports, NDAs, purchase orders
- Sample request (with a sample fee that is adjusted against the first bulk order)
- Dealer / distributor onboarding application

### 5.6 Content and trust
- **Learning hub**: blog, buying guides, "LFP vs NMC", safe charging, DIY pack-building tutorials, videos
- Certifications and quality page (factory, testing lab, QC process)
- Sustainability page: carbon footprint, recycling stats, green manufacturing
- Customer reviews with photos, verified-buyer badge
- Case studies (e.g. "200 e-rickshaw packs for XYZ Fleet")
- FAQ, store / dealer locator, contact, WhatsApp chat, callback request

### 5.7 Account
- Login with email/OTP, Google
- Profile, addresses, GST details
- Orders, invoices, warranties, saved pack configurations, quotes, Green Credits wallet
- Notification preferences (email / SMS / WhatsApp)

### 5.8 Admin console (internal)
- Catalogue management: products, variants, attributes, media, datasheets, bulk import
- Pricing: MRP, selling price, tier slabs, customer-specific price lists, coupons
- Inventory per warehouse, low-stock alerts, batch / serial number tracking
- Order management, shipment creation, hazardous-goods labelling
- RFQ and quotation management with PDF quote generation
- Warranty / RMA and take-back pickup queues
- CMS for banners, home page sections, blog and FAQs
- Customer and B2B account management (approvals, credit limits)
- Reports: sales, top products, conversion funnel, RFQ win rate, warranty failure rate by batch
- Role-based access control and audit log

---

## 6. Information architecture

```
Home
├── Shop
│   ├── Li-ion Cells
│   ├── EV Battery Packs
│   ├── Energy Storage (ESS)
│   ├── Specialty & Portable
│   ├── BMS & Electronics
│   ├── Chargers
│   ├── EV Components
│   └── Accessories & DIY
├── Shop by Application  (E-bike · E-scooter · E-rickshaw · Solar · Inverter · Drone · Robotics)
├── Custom Pack Builder
├── Battery Finder
├── For Business  (Bulk pricing · RFQ · Dealer program · OEM solutions)
├── Learn  (Guides · Blog · Videos · Calculators)
├── Sustainability  (Recycling / Take-back · Green Credits)
├── Support  (Track order · Warranty · Returns · FAQ · Contact)
└── Account  (Orders · Quotes · Warranties · Wishlist · Saved configs)
```

### 6.1 Home page sections (top to bottom)
1. Announcement bar (e.g. "Free shipping above ₹5,000 · BIS certified cells")
2. Header: logo, search, Shop mega-menu, Business, Learn, account, cart
3. **Hero**: headline *"Power that's built to last — and built to be green"*, with CTAs **Shop Batteries** and **Build a Custom Pack**
4. Trust strip: BIS / UN38.3 certified · up to 5-year warranty · pan-India delivery · in-house manufacturing
5. Shop by application (icon cards)
6. Featured categories
7. Best sellers / new arrivals carousel
8. Battery Finder teaser ("Not sure what you need? Find your battery in 60 seconds")
9. Custom Pack Builder promo
10. B2B banner ("Buying in bulk? Get factory pricing")
11. Sustainability counter ("12,480 batteries recycled · 340 t CO₂ saved")
12. Testimonials and case studies
13. Learning hub highlights
14. Newsletter signup
15. Footer: categories, company, support, policies, certifications, social links, payment icons

---

## 7. UI / visual design direction

### 7.1 Principles
- **Sleek and professional**: generous white space, clean grid, restrained use of colour.
- **Eco-friendly feel**: green palette, natural accents, leaf and circular motifs used sparingly.
- **Engineering credibility**: precise spec typography, data tables and diagrams instead of decorative clutter.
- **Mobile-first**: over 70% of traffic is expected from mobile.

### 7.2 Colour palette (green theme)

| Token | Hex | Usage |
|---|---|---|
| `primary-700` Forest | `#14532D` | Header, footer, headings |
| `primary-600` Emerald | `#15803D` | Primary buttons, links |
| `primary-500` Leaf | `#22C55E` | Highlights, success, charge indicators |
| `primary-100` Mint | `#DCFCE7` | Section backgrounds, chips |
| `accent` Lime Volt | `#A3E635` | Small energetic accents (badges, battery-level bars) — use sparingly |
| `neutral-900` Graphite | `#111827` | Body text |
| `neutral-500` Slate | `#6B7280` | Secondary text |
| `neutral-50` Off-white | `#F8FAF7` | Page background (slightly warm/green tint) |
| `warning` Amber | `#F59E0B` | Low stock, cautions |
| `danger` Red | `#DC2626` | Errors, hazardous-goods notices |

Before sign-off, the design team must check every text/background pair against WCAG 2.1 AA contrast (≥ 4.5:1 for body text). A dark-mode variant is optional (phase 2).

### 7.3 Typography
- Headings: **Poppins** or **Manrope** (modern, geometric)
- Body / UI: **Inter**
- Specs and numbers: tabular figures so columns align in comparison tables

### 7.4 Components and motifs
- Rounded corners (8–12 px), soft shadows, subtle green gradients in the hero
- A **battery-level indicator** motif reused for progress (checkout steps, Builder steps, stock level)
- Line icons with consistent stroke width
- Product cards: image, name, 3 key spec chips, price, rating, quick-add
- Micro-interactions: subtle "charging" animation on add-to-cart; respect `prefers-reduced-motion`

---

## 8. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | LCP < 2.5 s, CLS < 0.1 on mobile; images in WebP/AVIF, served via CDN |
| SEO | Server-side rendering, structured data (Product, Offer, Review, FAQ), clean URLs, sitemap |
| Accessibility | WCAG 2.1 AA; keyboard navigable; screen-reader labels |
| Security | OWASP Top 10, PCI-DSS-compliant payment gateway (no card data stored), rate limiting, 2FA for admin |
| Privacy | Compliance with India's DPDP Act 2023; consent management; data export / deletion |
| Availability | 99.9% uptime; daily backups; documented recovery plan |
| Scalability | Handle 10× traffic during sale events |
| Localisation | English at launch; Hindi (and possibly other regional languages) in phase 2; INR currency |
| Analytics | Funnel tracking, search analytics (zero-result queries), heatmaps |

## 9. Integrations (to be confirmed)

- **Payments:** Razorpay / PayU / Cashfree (UPI, EMI, cards)
- **Shipping:** Shiprocket / Delhivery / BlueDart (dangerous-goods capable lanes)
- **Messaging:** SMS / WhatsApp Business API / transactional email
- **ERP / accounting:** Tally or the existing ERP for inventory, invoicing and GST e-invoicing / e-way bills
- **CRM:** for B2B leads and RFQs (e.g. Zoho / HubSpot)
- **Search:** Algolia / Meilisearch / OpenSearch

## 10. Compliance and regulatory notes

- Show BIS registration numbers on product pages where mandatory.
- Ship lithium batteries per UN 38.3 / dangerous-goods rules; restrict air shipping where required.
- Meet Extended Producer Responsibility (EPR) obligations under the Battery Waste Management Rules, 2022. The take-back programme supports this.
- GST-compliant invoicing, e-invoicing and e-way bills for qualifying orders.
- Legal pages: Terms, Privacy, Shipping, Returns and Refunds, Warranty, Battery Safety.

---

## 11. Release roadmap

| Phase | Scope |
|---|---|
| **MVP (Phase 1)** | Catalogue and PDP, search and filters, cart and checkout, payments, order tracking, accounts, basic admin, learning hub (static), green UI system |
| **Phase 2** | B2B portal (tier pricing, RFQ, credit), Custom Pack Builder, Battery Finder and calculators, warranty registration and RMA, take-back programme and Green Credits |
| **Phase 3** | Second-life / refurbished store, Hindi localisation, PWA and push notifications, smart-BMS telemetry dashboard for customers, multi-vendor marketplace (verified partners selling compatible accessories) |

## 12. Open questions for stakeholders

1. What is the final launch SKU count, and is product data (specs, images, datasheets) ready?
2. Should prices be shown publicly for all products, or should some be "login to see price" for B2B?
3. Which ERP/accounting system is in use, and what is the source of truth for inventory?
4. Which courier partners are approved for lithium battery shipments?
5. Warranty terms per category, and who approves claims?
6. Is EMI / COD acceptable given the average order value and return risk?
7. Is the multi-vendor model (third-party sellers) a real business goal, or only a "nice to have"?
8. What is the brand assets status (logo, existing guidelines) for the green theme?

## 13. Next steps

1. Review and sign off this intent document (leadership + sales + ops).
2. Turn it into detailed user stories with acceptance criteria (epic per §5 subsection).
3. Design: wireframes for Home, PLP, PDP, Cart/Checkout and Custom Pack Builder, then high-fidelity designs in the green theme.
4. Technical architecture and stack decision.
5. Sprint planning for the MVP.
