import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { evaluatePin } from "@/lib/catalog/delivery";
import {
  getListing,
  getProductDetail,
  getProductsBySlugs,
  getSuggestions,
  loadCatalog,
  PAGE_SIZE,
  textSearchScores,
} from "@/server/catalog/queries";

// Needs a migrated and seeded database: `pnpm db:migrate && pnpm db:seed`.
const prisma = new PrismaClient();
afterAll(() => prisma.$disconnect());

const names = (r: { items: { name: string }[] }) => r.items.map((p) => p.name);

describe("p1 seed data", () => {
  it("has the SPEC §9.1 shape", async () => {
    const [cats, products, reviews, pins] = await Promise.all([
      prisma.category.findMany(),
      prisma.product.findMany(),
      prisma.review.count(),
      prisma.pinCode.count(),
    ]);
    expect(cats).toHaveLength(9);
    expect(cats.find((c) => c.slug === "refurbished")?.isActive).toBe(false);
    expect(products.length).toBeGreaterThanOrEqual(55);
    expect(reviews).toBeGreaterThanOrEqual(80);
    expect(pins).toBeGreaterThanOrEqual(40);
    expect(products.filter((p) => p.stock === 0).length).toBeGreaterThanOrEqual(3);
    expect(
      products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length,
    ).toBeGreaterThanOrEqual(4);
    expect(products.every((p) => p.mrp >= p.price)).toBe(true);
    expect(products.every((p) => p.images.length >= 1 && p.images.length <= 3)).toBe(true);
    // Reviews exist on ~25 products and ratings are denormalised from them.
    const reviewed = products.filter((p) => p.ratingCount > 0);
    expect(reviewed.length).toBeGreaterThanOrEqual(25);
  });

  it("excludes hidden categories from the catalogue", async () => {
    const all = await loadCatalog();
    expect(all.some((p) => p.categorySlug === "refurbished")).toBe(false);
  });
});

describe("listing query", () => {
  it("combines filters and sorting", async () => {
    const r = await getListing(
      { categorySlug: "ev-battery-packs" },
      { chemistry: "LFP", voltage: "51.2", capMin: "30", sort: "price-asc" },
    );
    expect(r.total).toBeGreaterThan(2);
    for (const p of r.items) {
      expect(p.chemistry).toBe("LFP");
      expect(p.nominalVoltage).toBe(51.2);
      expect(p.capacityAh!).toBeGreaterThanOrEqual(30);
    }
    const prices = r.items.map((p) => p.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it("paginates 24 at a time with 'load more'", async () => {
    const p1 = await getListing({}, {});
    expect(p1.items).toHaveLength(PAGE_SIZE);
    expect(p1.hasMore).toBe(true);
    const p3 = await getListing({}, { page: "3" });
    expect(p3.items.length).toBe(p3.total); // 59 < 72
    expect(p3.hasMore).toBe(false);
  });

  it("scopes by application", async () => {
    const r = await getListing({ application: "DRONE" }, {});
    expect(r.total).toBeGreaterThan(0);
    expect(r.items.every((p) => p.applications.includes("DRONE"))).toBe(true);
  });

  it("keeps filters across a reload: the same URL gives the same results", async () => {
    const params = { chemistry: ["LFP", "NMC"], capMin: "20", inStock: "1", sort: "capacity-desc" };
    const a = await getListing({}, params);
    const b = await getListing({}, params);
    expect(names(a)).toEqual(names(b));
    expect(a.items.every((p) => p.stock > 0)).toBe(true);
  });

  it("sorts out-of-range pages and bad values safely", async () => {
    const r = await getListing({}, { page: "-4", sort: "nonsense", capMin: "abc" });
    expect(r.page).toBe(1);
    expect(r.sort).toBe("relevance");
    expect(r.total).toBeGreaterThan(50);
  });
});

describe("search (FR-SRCH-02/03/04)", () => {
  it("AC: `48v 30ah lfp` returns only 48–51.2 V, ≥ 30 Ah, LFP products, shown as chips", async () => {
    const r = await getListing({}, { q: "48v 30ah lfp" });
    expect(r.total).toBeGreaterThan(3);
    for (const p of r.items) {
      expect(p.nominalVoltage!).toBeGreaterThanOrEqual(48);
      expect(p.nominalVoltage!).toBeLessThanOrEqual(51.2);
      expect(p.capacityAh!).toBeGreaterThanOrEqual(30);
      expect(p.chemistry).toBe("LFP");
    }
    expect(r.parsed.chips.map((c) => c.label)).toEqual(["48 V", "≥ 30 Ah", "LFP"]);
    expect(r.parsed.text).toEqual([]);
  });

  it("matches 'lithum' to 'lithium' with trigram similarity", async () => {
    const scores = await textSearchScores(["lithum"]);
    expect(scores).not.toBeNull();
    expect(scores!.size).toBeGreaterThan(0);
    const r = await getListing({}, { q: "lithum" });
    expect(r.total).toBeGreaterThan(0);
  });

  it("matches by SKU and by name", async () => {
    expect((await getListing({}, { q: "RE-BMS-002" })).items[0]?.name).toMatch(/Smart BMS 16S/);
    const charger = await getListing({}, { q: "charger" });
    expect(charger.total).toBeGreaterThanOrEqual(6);
    expect(charger.items.slice(0, 6).every((p) => p.categorySlug === "chargers")).toBe(true);
  });

  it("applies synonyms: ebike, rickshaw, inverter battery", async () => {
    const e = await getListing({}, { q: "ebike" });
    expect(e.total).toBeGreaterThan(3);
    expect(
      e.items.every((p) => p.applications.some((a) => a === "E_CYCLE" || a === "E_SCOOTER")),
    ).toBe(true);
    const r = await getListing({}, { q: "erickshaw" });
    expect(r.items.every((p) => p.applications.includes("E_RICKSHAW"))).toBe(true);
    const inv = await getListing({}, { q: "inverter battery" });
    expect(inv.items.every((p) => p.applications.includes("INVERTER"))).toBe(true);
  });

  it("requires every text word to match", async () => {
    const both = await getListing({}, { q: "scooter zzzzqqq" });
    expect(both.total).toBe(0);
  });

  it("returns nothing for nonsense (zero-result path)", async () => {
    const r = await getListing({}, { q: "xqzjwv" });
    expect(r.total).toBe(0);
  });

  it("suggests up to 6 products and 3 categories after 2+ characters", async () => {
    const s = await getSuggestions("char");
    expect(s.products.length).toBeGreaterThan(0);
    expect(s.products.length).toBeLessThanOrEqual(6);
    expect(s.categories.map((c) => c.slug)).toContain("chargers");
    expect(s.articles).toEqual([]);
  });

  it("does not break on SQL wildcards or quotes", async () => {
    for (const q of ["100%", "a_b", "o'brien", "\\", '"; DROP TABLE "Product"; --']) {
      await expect(getListing({}, { q })).resolves.toBeDefined();
    }
    expect(await prisma.product.count()).toBeGreaterThan(50);
  });
});

describe("product detail", () => {
  it("returns variants of the same group with tiers and a review breakdown", async () => {
    const slug = (await prisma.product.findFirstOrThrow({ where: { sku: "RE-EVP-005" } })).slug;
    const d = await getProductDetail(slug, "newest");
    expect(d).not.toBeNull();
    expect(d!.variants.map((v) => v.sku).sort()).toEqual([
      "RE-EVP-005",
      "RE-EVP-006",
      "RE-EVP-007",
    ]);
    expect(d!.tiers).toEqual([
      { minQty: 10, discountPct: 5 },
      { minQty: 50, discountPct: 10 },
    ]);
    const total = Object.values(d!.breakdown).reduce((a, b) => a + b, 0);
    expect(total).toBe(d!.product.ratingCount);
    expect(d!.reviews).toHaveLength(total);
  });

  it("sorts reviews by highest / lowest rating", async () => {
    const withReviews = await prisma.product.findFirstOrThrow({
      where: { ratingCount: { gte: 3 } },
    });
    const hi = await getProductDetail(withReviews.slug, "highest");
    const lo = await getProductDetail(withReviews.slug, "lowest");
    const hiR = hi!.reviews.map((r) => r.rating);
    const loR = lo!.reviews.map((r) => r.rating);
    expect(hiR).toEqual([...hiR].sort((a, b) => b - a));
    expect(loR).toEqual([...loR].sort((a, b) => a - b));
  });

  it("hides reviewer surnames (first name + initial)", async () => {
    const withReviews = await prisma.product.findFirstOrThrow({
      where: { ratingCount: { gte: 1 } },
    });
    const d = await getProductDetail(withReviews.slug, "newest");
    expect(d!.reviews.every((r) => /^\S+( \S\.)?$/.test(r.author))).toBe(true);
  });

  it("returns null for unknown or hidden products", async () => {
    expect(await getProductDetail("does-not-exist", "newest")).toBeNull();
  });

  it("looks up cards by slug for recently viewed, ignoring junk", async () => {
    const some = await prisma.product.findMany({ take: 3 });
    const cards = await getProductsBySlugs([
      ...some.map((p) => p.slug),
      "nope",
      "Bad Slug!",
      some[0]!.slug,
    ]);
    expect(cards.map((c) => c.slug)).toEqual(some.map((p) => p.slug));
  });
});

describe("PIN codes (BR-SHP)", () => {
  const eval_ = async (pin: string, hazmat: boolean) =>
    evaluatePin(
      await prisma.pinCode.findUnique({ where: { pincode: pin } }),
      hazmat,
      new Date(2026, 11, 14),
    );

  it("799001 is not serviceable", async () => {
    expect((await eval_("799001", false)).status).toBe("not-serviceable");
  });
  it("744101 blocks hazmat products only", async () => {
    expect((await eval_("744101", true)).status).toBe("hazmat-blocked");
    expect((await eval_("744101", false)).status).toBe("ok");
  });
  it("190001 delivers but not cash on delivery", async () => {
    expect(await eval_("190001", true)).toMatchObject({ status: "ok", codAllowed: false });
  });
  it("400001 delivers in 2 working days", async () => {
    const r = await eval_("400001", true);
    expect(r.status).toBe("ok");
    if (r.status === "ok") expect(new Date(r.etaDate).getDate()).toBe(16);
  });
  it("an unknown PIN is not serviceable", async () => {
    expect((await eval_("999999", false)).status).toBe("not-serviceable");
  });
});

describe("wishlist and stock alerts", () => {
  it("allow one row per user and product (AC)", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "ravi@demo.roy" } });
    const product = await prisma.product.findFirstOrThrow({ where: { stock: 0 } });
    await prisma.stockAlert.deleteMany({ where: { userId: user.id, productId: product.id } });
    const data = { userId: user.id, productId: product.id };
    const key = { userId_productId: data };
    await prisma.stockAlert.upsert({ where: key, update: {}, create: data });
    await prisma.stockAlert.upsert({ where: key, update: {}, create: data });
    expect(await prisma.stockAlert.count({ where: data })).toBe(1);
    await expect(prisma.stockAlert.create({ data })).rejects.toThrow();
    await prisma.stockAlert.deleteMany({ where: data });

    await prisma.wishlistItem.deleteMany({ where: data });
    await prisma.wishlistItem.create({ data });
    await expect(prisma.wishlistItem.create({ data })).rejects.toThrow();
    await prisma.wishlistItem.deleteMany({ where: data });
  });
});
