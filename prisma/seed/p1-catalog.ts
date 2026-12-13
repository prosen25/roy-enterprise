import bcrypt from "bcryptjs";
import type { Prisma, PrismaClient } from "@prisma/client";
import { DEMO_PASSWORD } from "../../src/lib/demo-accounts";
import {
  CATEGORIES,
  PIN_CODES,
  PRODUCTS,
  REVIEWERS,
  reviewText,
  type SeedProduct,
} from "./p1-catalog-data";

/** Deterministic PRNG so re-running the seed produces identical data. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(([^)]*)\)/g, "$1")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const DAY = 86_400_000;
const NOW = Date.now();

function describe(p: SeedProduct, categoryName: string): string {
  const bullets: string[] = [];
  if (p.v && p.ah)
    bullets.push(`**${p.v} V, ${p.ah} Ah**${p.wh ? ` (${(p.wh / 1000).toFixed(2)} kWh)` : ""}`);
  if (p.chem) bullets.push(`**${p.chem === "LFP" ? "LiFePO₄ (LFP)" : p.chem}** chemistry`);
  if (p.cycles) bullets.push(`Rated for **${p.cycles.toLocaleString("en-IN")} charge cycles**`);
  if (p.cont) bullets.push(`Up to **${p.cont} A** continuous${p.peak ? `, ${p.peak} A peak` : ""}`);
  if (p.bms)
    bullets.push(
      p.bmsType === "SMART_BT"
        ? "Built-in **smart BMS** with Bluetooth app"
        : "Built-in **BMS** with protection and balancing",
    );
  if (p.chargerV && p.chargerA) bullets.push(`**${p.chargerV} V, ${p.chargerA} A** output`);
  if (p.controllerA) bullets.push(`Up to **${p.controllerA} A** controller current`);
  if (p.motorW) bullets.push(`**${p.motorW} W** rated motor power`);
  bullets.push(
    `**${p.warranty >= 12 ? `${p.warranty / 12}-year` : `${p.warranty}-month`}** warranty`,
  );
  const lithium = p.chem || p.cat === "ev-battery-packs" || p.cat === "energy-storage";
  return [
    `## Overview`,
    `${p.short} Part of Roy Enterprise's ${categoryName.toLowerCase()} range${lithium ? ", built around quality-screened lithium cells" : ""}.`,
    `## Highlights`,
    bullets.map((b) => `- ${b}`).join("\n"),
    ...(lithium
      ? [
          `## Safety`,
          `Lithium batteries must be charged with a matching charger, kept dry and protected from impact. See the battery safety page for storage and transport guidance.`,
        ]
      : []),
    `## In the box`,
    `The product, a quick-start sheet and the warranty card. Prototype listing: images are illustrations and prices are placeholders.`,
  ].join("\n\n");
}

export async function seedP1(prisma: PrismaClient) {
  // ── Categories
  const catId = new Map<string, string>();
  for (const [i, c] of CATEGORIES.entries()) {
    const row = await prisma.category.upsert({
      where: { slug: c.slug },
      update: {
        name: c.name,
        description: c.description,
        icon: c.icon,
        sortOrder: i,
        isActive: c.isActive ?? true,
      },
      create: {
        slug: c.slug,
        name: c.name,
        description: c.description,
        icon: c.icon,
        sortOrder: i,
        isActive: c.isActive ?? true,
      },
    });
    catId.set(c.slug, row.id);
  }
  const catName = new Map(CATEGORIES.map((c) => [c.slug, c.name]));

  // ── Products + default price tiers (BR-PRC-2)
  const productId = new Map<string, string>();
  for (const [i, p] of PRODUCTS.entries()) {
    const slug = slugify(p.name);
    const mrp = p.mrp ?? Math.max(p.price, Math.round((p.price * 1.18) / 100) * 100);
    const images = [1, 2, 3]
      .slice(0, p.cat === "accessories-diy" ? 1 : 3)
      .map((n) => `/products/${p.img}-${n}.svg`);
    const isHazmat = [
      "li-ion-cells",
      "ev-battery-packs",
      "energy-storage",
      "specialty-portable",
    ].includes(p.cat);
    const energyWh = p.wh ?? (p.v && p.ah ? Math.round(p.v * p.ah) : null);
    const documents = [{ label: "Datasheet (PDF)", path: `/documents/${slug}/datasheet` }];
    if (isHazmat)
      documents.push({ label: "Safety data sheet (PDF)", path: `/documents/${slug}/safety` });
    else if (p.cat === "chargers" || p.cat === "ev-components")
      documents.push({ label: "User manual (PDF)", path: `/documents/${slug}/manual` });
    const data: Prisma.ProductUncheckedCreateInput = {
      slug,
      sku: p.sku,
      name: p.name,
      categoryId: catId.get(p.cat)!,
      variantGroup: p.group ?? null,
      applications: p.apps ?? [],
      shortDescription: p.short,
      description: describe(p, catName.get(p.cat)!),
      images,
      price: p.price,
      mrp,
      priceOnRequest: p.onRequest ?? false,
      stock: p.stock,
      lowStockThreshold: 5,
      warrantyMonths: p.warranty,
      isFeatured: p.featured ?? false,
      isNew: p.isNew ?? false,
      isHazmat,
      serialized: p.serialized ?? false,
      chemistry: p.chem ?? null,
      cellFormat: p.fmt ?? null,
      nominalVoltage: p.v ?? null,
      capacityAh: p.ah ?? null,
      energyWh,
      configuration: p.cfg ?? null,
      seriesCount: p.series ?? null,
      contDischargeA: p.cont ?? null,
      peakDischargeA: p.peak ?? null,
      cycleLife: p.cycles ?? null,
      weightKg: p.kg ?? null,
      lengthMm: p.dims?.[0] ?? null,
      widthMm: p.dims?.[1] ?? null,
      heightMm: p.dims?.[2] ?? null,
      connector: p.conn ?? null,
      bmsIncluded: p.bms ?? null,
      bmsType: p.bmsType ?? null,
      tempMinC: p.temp?.[0] ?? null,
      tempMaxC: p.temp?.[1] ?? null,
      certifications: p.certs ?? [],
      chargerOutputV: p.chargerV ?? null,
      chargerCurrentA: p.chargerA ?? null,
      controllerMaxA: p.controllerA ?? null,
      motorPowerW: p.motorW ?? null,
      documents,
      createdAt: new Date(NOW - (p.isNew ? 3 + (i % 10) : 30 + i * 4) * DAY),
    };
    const row = await prisma.product.upsert({ where: { slug }, update: data, create: data });
    productId.set(p.sku, row.id);
    await prisma.priceTier.deleteMany({ where: { productId: row.id } });
    await prisma.priceTier.createMany({
      data: [
        { productId: row.id, minQty: 10, discountPct: 5 },
        { productId: row.id, minQty: 50, discountPct: 10 },
      ],
    });
  }

  // ── PIN codes (SPEC §9.2)
  for (const [pincode, city, state, etaDays, flags] of PIN_CODES) {
    const data = {
      city,
      state,
      etaDays,
      serviceable: flags?.serviceable ?? true,
      hazmatAllowed: flags?.hazmat ?? true,
      codAllowed: flags?.cod ?? true,
    };
    await prisma.pinCode.upsert({ where: { pincode }, update: data, create: { pincode, ...data } });
  }

  // ── Reviewers and ~80 reviews across 25 products
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const reviewerIds: string[] = [];
  for (const [i, name] of REVIEWERS.entries()) {
    const email = `reviewer${i + 1}@seed.roy`;
    const u = await prisma.user.upsert({
      where: { email },
      update: { name },
      create: { email, name, passwordHash },
    });
    reviewerIds.push(u.id);
  }

  const rand = mulberry32(42);
  const reviewed = PRODUCTS.filter(
    (p) => ["ev-battery-packs", "energy-storage"].includes(p.cat) && !p.onRequest,
  )
    .concat(PRODUCTS.filter((p) => p.cat === "li-ion-cells").slice(0, 2))
    .concat(PRODUCTS.filter((p) => p.cat === "chargers").slice(0, 3))
    .concat(PRODUCTS.filter((p) => p.cat === "specialty-portable").slice(0, 2))
    .concat(PRODUCTS.filter((p) => p.cat === "bms-electronics").slice(0, 1))
    .slice(0, 25);
  let count = 0;
  for (const [pi, p] of reviewed.entries()) {
    const n = pi < 5 ? 4 : 3; // 5×4 + 20×3 = 80
    const order = [...reviewerIds].sort(() => rand() - 0.5).slice(0, n);
    for (const [ri, userId] of order.entries()) {
      const r = rand();
      const rating = r < 0.55 ? 5 : r < 0.85 ? 4 : r < 0.95 ? 3 : 2;
      const [title, body] = reviewText(pi + ri, rating);
      const data = {
        rating,
        title,
        body,
        isVerifiedBuyer: rand() < 0.65,
        createdAt: new Date(NOW - Math.floor(rand() * 120 + 2) * DAY),
      };
      await prisma.review.upsert({
        where: { productId_userId: { productId: productId.get(p.sku)!, userId } },
        update: data,
        create: { productId: productId.get(p.sku)!, userId, ...data },
      });
      count++;
    }
  }

  // ── Denormalised rating on the product (read by listing sort and cards)
  const groups = await prisma.review.groupBy({
    by: ["productId"],
    where: { isHidden: false },
    _avg: { rating: true },
    _count: { _all: true },
  });
  for (const g of groups) {
    await prisma.product.update({
      where: { id: g.productId },
      data: { ratingAvg: Number((g._avg.rating ?? 0).toFixed(2)), ratingCount: g._count._all },
    });
  }
  return { products: PRODUCTS.length, reviews: count, pins: PIN_CODES.length };
}
