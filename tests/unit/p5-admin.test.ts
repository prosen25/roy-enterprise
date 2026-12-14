import { afterEach, describe, expect, it, vi } from "vitest";
import { toCsv } from "@/lib/admin/csv";
import { diffFields } from "@/lib/admin/diff";
import { demoLogins } from "@/lib/demo-accounts";
import {
  istDay,
  istDayStart,
  kpis,
  lastDays,
  revenueByDay,
  topProducts,
} from "@/lib/admin/metrics";
import { productSchema } from "@/server/admin/products";
import { couponSchema } from "@/server/admin/store";

// 14 Dec 2026, 12:00 in India.
const NOW = new Date("2026-12-14T06:30:00Z");
const order = (daysAgo: number, total: number, status = "CONFIRMED") => ({
  total,
  status,
  createdAt: new Date(NOW.getTime() - daysAgo * 86_400_000),
});

describe("p5: dashboard figures", () => {
  const orders = [
    order(0, 1000),
    order(0, 500, "PENDING_PAYMENT"),
    order(0, 700, "CANCELLED"),
    order(6, 2000, "DELIVERED"),
    order(7, 4000, "SHIPPED"),
    order(29, 8000, "PACKED"),
    order(30, 16_000, "DELIVERED"),
  ];

  it("counts revenue from CONFIRMED on, in 1, 7 and 30 day windows", () => {
    expect(kpis(orders, NOW)).toEqual({
      revenueToday: 1000,
      revenue7: 3000,
      revenue30: 15_000,
      ordersToday: 2, // the cancelled one does not count
      averageOrderValue: 3750,
    });
  });

  it("is all zeros with no orders", () => {
    expect(kpis([], NOW)).toMatchObject({ revenue30: 0, averageOrderValue: 0 });
  });

  it("gives one row per day, oldest first", () => {
    const series = revenueByDay(orders, NOW);
    expect(series).toHaveLength(30);
    expect(series[0]).toEqual({ day: "2026-11-15", revenue: 8000, orders: 1 });
    expect(series[29]).toEqual({ day: "2026-12-14", revenue: 1000, orders: 1 });
  });

  it("starts a day at midnight in India", () => {
    expect(istDay(new Date("2026-12-13T18:29:59Z"))).toBe("2026-12-13");
    expect(istDay(new Date("2026-12-13T18:30:00Z"))).toBe("2026-12-14");
    expect(istDayStart("2026-12-14").toISOString()).toBe("2026-12-13T18:30:00.000Z");
    expect(lastDays(2, NOW)).toEqual(["2026-12-13", "2026-12-14"]);
  });

  it("ranks products by what they earned after coupons", () => {
    const line = (name: string, qty: number, lineTotal: number, couponShare = 0) => ({
      name,
      qty,
      lineTotal,
      couponShare,
    });
    const top = topProducts([line("A", 1, 100), line("B", 2, 300, 50), line("A", 3, 200)], 1);
    expect(top).toEqual([{ name: "A", qty: 4, revenue: 300 }]);
  });
});

describe("p5: audit comparison", () => {
  it("lists only what changed, including added and removed fields", () => {
    expect(
      diffFields(
        { price: 100, name: "X", tags: ["a"], old: 1, box: { a: 1, b: 2 } },
        { price: 120, name: "X", tags: ["a"], added: false, box: { b: 2, a: 1 } },
      ),
    ).toEqual([
      { field: "added", before: "—", after: "false" },
      { field: "old", before: "1", after: "—" },
      { field: "price", before: "100", after: "120" },
    ]);
  });

  it("treats a missing side as created or deleted", () => {
    expect(diffFields(null, { code: "A" })).toEqual([{ field: "code", before: "—", after: "A" }]);
    expect(diffFields({ code: "A" }, undefined)).toHaveLength(1);
  });
});

describe("p5: CSV", () => {
  it("quotes separators and defuses spreadsheet formulas", () => {
    expect(toCsv([["a,b", 'say "hi"', "=HYPERLINK(1)", "@x", -5]])).toBe(
      `"a,b","say ""hi""",'=HYPERLINK(1),'@x,-5\r\n`,
    );
  });
});

const PRODUCT = {
  name: "Test charger",
  sku: "t-1",
  categoryId: "c",
  variantGroup: "",
  applications: [],
  shortDescription: "Short",
  description: "Long",
  images: ["/products/charger-1.svg"],
  documents: [],
  price: 100,
  mrp: 120,
  priceOnRequest: false,
  stock: 1,
  lowStockThreshold: 5,
  warrantyMonths: 12,
  isFeatured: false,
  isNew: false,
  isHazmat: false,
  serialized: false,
  isActive: true,
  chemistry: null,
  cellFormat: null,
  nominalVoltage: null,
  capacityAh: null,
  energyWh: null,
  configuration: "",
  seriesCount: null,
  contDischargeA: null,
  peakDischargeA: null,
  cycleLife: null,
  weightKg: null,
  lengthMm: null,
  widthMm: null,
  heightMm: null,
  connector: "",
  bmsIncluded: null,
  bmsType: null,
  tempMinC: null,
  tempMaxC: null,
  certifications: [],
  chargerOutputV: null,
  chargerCurrentA: null,
  controllerMaxA: null,
  motorPowerW: null,
  tiers: [],
};

describe("p5: what the admin may enter", () => {
  const product = (over: object) => productSchema.safeParse({ ...PRODUCT, ...over }).success;

  it("validates products", () => {
    expect(product({})).toBe(true);
    expect(product({ mrp: 90 })).toBe(false);
    expect(product({ price: 0 })).toBe(false);
    expect(product({ price: 0, mrp: 0, priceOnRequest: true })).toBe(true);
    expect(product({ stock: Number.NaN })).toBe(false);
    expect(product({ images: [] })).toBe(false);
    const tier = { minQty: 10, discountPct: 5 };
    expect(product({ tiers: [tier, tier] })).toBe(false);
  });

  it("only accepts same-site document paths", () => {
    const doc = (path: string) => product({ documents: [{ label: "D", path }] });
    expect(doc("/documents/x/datasheet")).toBe(true);
    for (const bad of ["javascript:alert(1)", "//evil.example", "https://evil.example", "/\\evil"])
      expect(doc(bad)).toBe(false);
  });

  it("validates coupons", () => {
    const base = {
      code: "save10",
      type: "PERCENT",
      value: 10,
      maxDiscount: null,
      minOrder: null,
      validFrom: "2026-01-01",
      validTo: "2026-12-31",
      usageLimit: null,
      perUserLimit: 1,
      isActive: true,
      b2bOnly: false,
      firstOrderOnly: false,
      categorySlug: null,
    };
    expect(couponSchema.parse(base).code).toBe("SAVE10");
    expect(couponSchema.safeParse({ ...base, value: 95 }).success).toBe(false);
    expect(couponSchema.safeParse({ ...base, type: "FLAT", value: 95 }).success).toBe(true);
    expect(couponSchema.safeParse({ ...base, validTo: "2025-01-01" }).success).toBe(false);
  });
});

describe("p5: the public demo picker", () => {
  afterEach(() => vi.unstubAllEnvs());
  const admins = () => demoLogins().filter((a) => a.role === "ADMIN");

  it("offers the admin only when asked to", () => {
    vi.stubEnv("DEMO_ADMIN_LOGIN", "");
    expect(admins()).toEqual([]);
    expect(demoLogins().map((a) => a.email)).toContain("ravi@demo.roy");
    vi.stubEnv("DEMO_ADMIN_LOGIN", "true");
    expect(admins()).toHaveLength(1);
  });
});
