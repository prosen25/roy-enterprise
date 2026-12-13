/** Price helpers (BR-PRC). Prices are whole rupees including GST. */

export type Tier = { minQty: number; discountPct: number };

export const DEFAULT_TIERS: Tier[] = [
  { minQty: 10, discountPct: 5 },
  { minQty: 50, discountPct: 10 },
];

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
export const formatINR = (rupees: number) => inr.format(rupees);

/** Highest tier discount whose minQty ≤ qty (BR-PRC-2). */
export function tierPct(tiers: Tier[], qty: number): number {
  return tiers.reduce(
    (best, t) => (t.minQty <= qty && t.discountPct > best ? t.discountPct : best),
    0,
  );
}

/** Retail unit price after the quantity tier, rounded to the nearest rupee. */
export function tierUnitPrice(price: number, tiers: Tier[], qty: number): number {
  return Math.round(price * (1 - tierPct(tiers, qty) / 100));
}

/** % off MRP, whole number; 0 when there is no saving. */
export function percentOff(price: number, mrp: number): number {
  if (mrp <= price || mrp <= 0) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

/** Rows for the tier table on the product page: "1–9 → ₹x, 10–49 → ₹y (5% off)". */
export function tierRows(price: number, tiers: Tier[]) {
  const sorted = [{ minQty: 1, discountPct: 0 }, ...[...tiers].sort((a, b) => a.minQty - b.minQty)];
  return sorted.map((t, i) => {
    const next = sorted[i + 1];
    const range = next ? `${t.minQty}–${next.minQty - 1}` : `${t.minQty}+`;
    return {
      range,
      minQty: t.minQty,
      discountPct: t.discountPct,
      unitPrice: tierUnitPrice(price, tiers, t.minQty),
    };
  });
}

/** "Buy 10+ save 5%" hint for the first tier. */
export function tierHint(tiers: Tier[]): string | null {
  const first = [...tiers].filter((t) => t.discountPct > 0).sort((a, b) => a.minQty - b.minQty)[0];
  return first ? `Buy ${first.minQty}+ save ${first.discountPct}%` : null;
}
