import { describe, expect, it } from "vitest";
import {
  allocate,
  evaluateCoupon,
  includedGst,
  priceCart,
  splitGst,
  upsellHint,
  type CouponRule,
  type PriceLine,
  type StoreSettings,
} from "@/lib/orders/pricing";
import { DEFAULT_TIERS } from "@/lib/catalog/price";
import { emiPlan, paymentOptions } from "@/lib/orders/payment-methods";

const settings: StoreSettings = {
  flatShippingFee: 149,
  hazmatFee: 99,
  freeShippingThreshold: 5000,
  codLimit: 10000,
  companyState: "West Bengal",
  defaultGstRatePct: 18,
};

const line = (over: Partial<PriceLine> = {}): PriceLine => ({
  productId: "p",
  qty: 1,
  price: 1000,
  tiers: DEFAULT_TIERS,
  categorySlug: "chargers",
  gstRatePct: 18,
  isHazmat: false,
  ...over,
});

const now = new Date("2026-06-01");
const coupon = (over: Partial<CouponRule> = {}): CouponRule => ({
  code: "GREEN10",
  type: "PERCENT",
  value: 10,
  maxDiscount: 1000,
  minOrder: 2000,
  validFrom: new Date("2025-01-01"),
  validTo: new Date("2030-01-01"),
  usageLimit: null,
  perUserLimit: 1,
  isActive: true,
  b2bOnly: false,
  firstOrderOnly: false,
  categorySlug: null,
  ...over,
});
const fresh = { total: 0, byUser: 0, userOrders: 0 };

describe("tier pricing", () => {
  it("applies 5% from 10 units and 10% from 50", () => {
    expect(priceCart([line({ qty: 9 })], settings).tierDiscount).toBe(0);
    const twelve = priceCart([line({ qty: 12, price: 1199 })], settings);
    expect(twelve.lines[0]).toMatchObject({ unitPrice: 1139, lineTotal: 13668, tierPct: 5 });
    expect(twelve.subtotal).toBe(14388);
    expect(twelve.tierDiscount).toBe(720);
    expect(priceCart([line({ qty: 50 })], settings).lines[0]!.unitPrice).toBe(900);
  });
});

describe("shipping and hazmat fees (BR-SHP)", () => {
  it("AC: ₹4,800 pays shipping, plus hazmat when applicable", () => {
    expect(priceCart([line({ price: 4800 })], settings)).toMatchObject({
      shippingFee: 149,
      hazmatFee: 0,
      total: 4949,
    });
    expect(priceCart([line({ price: 4800, isHazmat: true })], settings).total).toBe(5048);
  });
  it("AC: ₹5,000 and above ships free with no hazmat fee", () => {
    expect(priceCart([line({ price: 5000, isHazmat: true })], settings)).toMatchObject({
      shippingFee: 0,
      hazmatFee: 0,
      total: 5000,
    });
  });
  it("judges the threshold after the coupon discount", () => {
    const r = priceCart([line({ price: 5200 })], settings, { coupon: coupon(), now });
    expect(r.couponDiscount).toBe(520);
    expect(r.shippingFee).toBe(149);
  });
  it("charges nothing for an empty cart", () => {
    expect(priceCart([], settings).total).toBe(0);
  });
});

describe("coupons (BR-CPN)", () => {
  const lines = [{ lineTotal: 20000, categorySlug: "chargers" }];
  it("caps a percentage at maxDiscount and rounds to the rupee", () => {
    expect(evaluateCoupon(coupon(), lines, fresh, now)).toEqual({ ok: true, discount: 1000 });
    expect(evaluateCoupon(coupon(), [{ lineTotal: 2005, categorySlug: "x" }], fresh, now)).toEqual({
      ok: true,
      discount: 201,
    });
  });
  it.each([
    ["expired", coupon({ validTo: new Date("2025-12-31") }), fresh, /expired/],
    ["inactive", coupon({ isActive: false }), fresh, /not active/],
    ["below minimum", coupon({ minOrder: 25000 }), fresh, /₹5000 more/],
    ["used up", coupon({ usageLimit: 5 }), { ...fresh, total: 5 }, /fully used/],
    ["used by user", coupon(), { ...fresh, byUser: 1 }, /already used/],
    ["first order only", coupon({ firstOrderOnly: true }), { ...fresh, userOrders: 1 }, /first/],
    ["b2b only", coupon({ b2bOnly: true }), fresh, /business/],
    ["no eligible item", coupon({ categorySlug: "accessories-diy" }), fresh, /No item/],
  ])("rejects: %s", (_name, c, usage, message) => {
    const r = evaluateCoupon(c, lines, usage, now);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(message);
  });
  it("discounts only the coupon's category", () => {
    const r = priceCart(
      [
        line({ price: 1000, categorySlug: "accessories-diy" }),
        line({ price: 3000, categorySlug: "chargers" }),
      ],
      settings,
      { coupon: coupon({ categorySlug: "accessories-diy", value: 15, minOrder: null }), now },
    );
    expect(r.couponDiscount).toBe(150);
    expect(r.lines.map((l) => l.couponShare)).toEqual([150, 0]);
  });
  it("splits a discount so the shares add up exactly", () => {
    expect(allocate(100, [1, 1, 1]).reduce((a, b) => a + b)).toBe(100);
    expect(allocate(10, [0, 5])).toEqual([0, 10]);
  });
});

describe("GST (BR-GST)", () => {
  it("extracts the tax from a GST-inclusive price", () => {
    expect(includedGst(1180, 18)).toEqual({ taxablePaise: 100000, gstPaise: 18000 });
  });
  it("taxable + GST equals the total, fees and coupon included", () => {
    const r = priceCart(
      [line({ price: 2333, gstRatePct: 12 }), line({ price: 999, isHazmat: true })],
      settings,
      { coupon: coupon(), now },
    );
    expect(r.taxablePaise + r.gstPaise).toBe(r.total * 100);
  });
  it("splits CGST + SGST inside the home state and IGST outside", () => {
    expect(splitGst(18001, "west bengal", "West Bengal")).toEqual({
      igstPaise: 0,
      cgstPaise: 9000,
      sgstPaise: 9001,
    });
    expect(splitGst(18000, "Maharashtra", "West Bengal").igstPaise).toBe(18000);
  });
});

describe("upsell hint (FR-CRT-03)", () => {
  it("appears only when the next tier is close and in stock", () => {
    expect(upsellHint(DEFAULT_TIERS, 4, 100)).toBe("Add 6 more to unlock 5% bulk discount");
    expect(upsellHint(DEFAULT_TIERS, 1, 100)).toBeNull();
    expect(upsellHint(DEFAULT_TIERS, 30, 100)).toBe("Add 20 more to unlock 10% bulk discount");
    expect(upsellHint(DEFAULT_TIERS, 8, 9)).toBeNull();
    expect(upsellHint(DEFAULT_TIERS, 60, 100)).toBeNull();
  });
});

describe("payment methods (BR-PAY)", () => {
  const available = (total: number, codAllowed = true) =>
    paymentOptions({ total, codAllowed, codLimit: 10000 })
      .filter((o) => o.available)
      .map((o) => o.method);
  it("offers EMI from ₹3,000 and COD up to ₹10,000 where the PIN allows", () => {
    expect(available(2999)).not.toContain("EMI");
    expect(available(3000)).toContain("EMI");
    expect(available(10000)).toContain("COD");
    expect(available(10001)).not.toContain("COD");
    expect(available(500, false)).toEqual(["UPI", "CARD", "NETBANKING", "WALLET"]);
  });
  it("gives a 3/6/9/12 month EMI plan with interest", () => {
    const plan = emiPlan(12000);
    expect(plan.map((p) => p.months)).toEqual([3, 6, 9, 12]);
    expect(plan[3]!.monthly).toBe(1078);
  });
});
