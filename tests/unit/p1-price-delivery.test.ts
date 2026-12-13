import { describe, expect, it } from "vitest";
import {
  DEFAULT_TIERS,
  formatINR,
  percentOff,
  tierHint,
  tierPct,
  tierRows,
  tierUnitPrice,
} from "@/lib/catalog/price";
import { estimateDelivery, evaluatePin, PIN_REGEX } from "@/lib/catalog/delivery";

describe("tier pricing (BR-PRC-2)", () => {
  it("uses the highest tier whose minQty ≤ qty", () => {
    expect(tierPct(DEFAULT_TIERS, 1)).toBe(0);
    expect(tierPct(DEFAULT_TIERS, 9)).toBe(0);
    expect(tierPct(DEFAULT_TIERS, 10)).toBe(5);
    expect(tierPct(DEFAULT_TIERS, 49)).toBe(5);
    expect(tierPct(DEFAULT_TIERS, 50)).toBe(10);
    expect(tierPct(DEFAULT_TIERS, 500)).toBe(10);
  });
  it("rounds the unit price to the nearest rupee", () => {
    expect(tierUnitPrice(1199, DEFAULT_TIERS, 12)).toBe(1139); // 1139.05
    expect(tierUnitPrice(199, DEFAULT_TIERS, 50)).toBe(179); // 179.1
    expect(tierUnitPrice(9499, DEFAULT_TIERS, 1)).toBe(9499);
  });
  it("builds the tier table and hint", () => {
    expect(tierRows(1000, DEFAULT_TIERS)).toEqual([
      { range: "1–9", minQty: 1, discountPct: 0, unitPrice: 1000 },
      { range: "10–49", minQty: 10, discountPct: 5, unitPrice: 950 },
      { range: "50+", minQty: 50, discountPct: 10, unitPrice: 900 },
    ]);
    expect(tierHint(DEFAULT_TIERS)).toBe("Buy 10+ save 5%");
    expect(tierHint([])).toBeNull();
  });
  it("formats rupees in Indian grouping and computes % off", () => {
    expect(formatINR(129999)).toMatch(/1,29,999/);
    expect(percentOff(800, 1000)).toBe(20);
    expect(percentOff(1000, 1000)).toBe(0);
    expect(percentOff(0, 0)).toBe(0);
  });
});

describe("delivery estimate (BR-SHP)", () => {
  it("adds etaDays and skips Sundays", () => {
    // Fri 11 Dec 2026 + 2 days: Sat, (skip Sun), Mon 14
    expect(estimateDelivery(new Date(2026, 11, 11), 2).getDate()).toBe(14);
    // Mon 14 + 3 → Thu 17
    expect(estimateDelivery(new Date(2026, 11, 14), 3).getDate()).toBe(17);
    // Sat 12 + 1 → Mon 14
    expect(estimateDelivery(new Date(2026, 11, 12), 1).getDate()).toBe(14);
  });
  it("never lands on a Sunday", () => {
    for (let d = 0; d < 14; d++)
      for (let eta = 0; eta < 10; eta++)
        expect(estimateDelivery(new Date(2026, 11, 1 + d), eta).getDay()).not.toBe(0);
  });
});

describe("evaluatePin", () => {
  const row = {
    city: "Mumbai",
    state: "Maharashtra",
    serviceable: true,
    hazmatAllowed: true,
    codAllowed: true,
    etaDays: 2,
  };
  const today = new Date(2026, 11, 14);
  it("validates the format", () => {
    expect(PIN_REGEX.test("400001")).toBe(true);
    expect(PIN_REGEX.test("012345")).toBe(false);
    expect(PIN_REGEX.test("4000")).toBe(false);
  });
  it("is not serviceable when unknown or flagged", () => {
    expect(evaluatePin(null, false, today)).toEqual({ status: "not-serviceable" });
    expect(evaluatePin({ ...row, serviceable: false }, false, today)).toEqual({
      status: "not-serviceable",
    });
  });
  it("blocks hazmat products only where hazmat is not allowed", () => {
    const blocked = { ...row, hazmatAllowed: false };
    expect(evaluatePin(blocked, true, today).status).toBe("hazmat-blocked");
    expect(evaluatePin(blocked, false, today).status).toBe("ok");
  });
  it("returns the ETA and COD flag", () => {
    const r = evaluatePin({ ...row, codAllowed: false }, true, today);
    expect(r).toMatchObject({ status: "ok", city: "Mumbai", codAllowed: false });
    if (r.status === "ok") expect(new Date(r.etaDate).getDate()).toBe(16);
  });
});
