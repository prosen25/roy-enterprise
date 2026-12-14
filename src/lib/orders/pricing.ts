/**
 * The one pricing module (PLAN §5): BR-PRC, BR-GST, BR-SHP fees and BR-CPN.
 * Pure functions; the server is the only source of prices. Amounts are whole rupees unless named *Paise.
 */
import { tierPct, tierUnitPrice, type Tier } from "@/lib/catalog/price";

export type PriceLine = {
  productId: string;
  qty: number;
  /** List price per unit, including GST. */
  price: number;
  tiers: Tier[];
  categorySlug: string;
  gstRatePct: number;
  isHazmat: boolean;
};

export type StoreSettings = {
  flatShippingFee: number;
  hazmatFee: number;
  freeShippingThreshold: number;
  codLimit: number;
  companyState: string;
  defaultGstRatePct: number;
};

export type CouponRule = {
  code: string;
  type: "PERCENT" | "FLAT";
  value: number;
  maxDiscount: number | null;
  minOrder: number | null;
  validFrom: Date;
  validTo: Date;
  usageLimit: number | null;
  perUserLimit: number;
  isActive: boolean;
  b2bOnly: boolean;
  firstOrderOnly: boolean;
  categorySlug: string | null;
};

/** Redemption history. `byUser` and `userOrders` are 0 for a guest and rechecked at order placement. */
export type CouponUsage = { total: number; byUser: number; userOrders: number };

export type CouponResult = { ok: true; discount: number } | { ok: false; error: string };

export type PricedLine = PriceLine & {
  tierPct: number;
  unitPrice: number;
  lineTotal: number;
  couponShare: number;
  taxablePaise: number;
  gstPaise: number;
};

export type PricedCart = {
  lines: PricedLine[];
  /** At list price. */
  subtotal: number;
  tierDiscount: number;
  couponDiscount: number;
  shippingFee: number;
  hazmatFee: number;
  total: number;
  taxablePaise: number;
  gstPaise: number;
  /** Null when no coupon was supplied. */
  coupon: CouponResult | null;
};

export function evaluateCoupon(
  c: CouponRule,
  lines: { lineTotal: number; categorySlug: string }[],
  usage: CouponUsage,
  now: Date,
): CouponResult {
  const fail = (error: string) => ({ ok: false as const, error });
  if (!c.isActive) return fail("This coupon is not active.");
  if (now < c.validFrom) return fail("This coupon is not valid yet.");
  if (now > c.validTo) return fail("This coupon has expired.");
  if (c.b2bOnly) return fail("This coupon is for business accounts only.");
  const goods = lines.reduce((s, l) => s + l.lineTotal, 0);
  if (c.minOrder && goods < c.minOrder)
    return fail(`Add items worth ₹${c.minOrder - goods} more to use this coupon.`);
  if (c.usageLimit !== null && usage.total >= c.usageLimit)
    return fail("This coupon has been fully used.");
  if (usage.byUser >= c.perUserLimit) return fail("You have already used this coupon.");
  if (c.firstOrderOnly && usage.userOrders > 0)
    return fail("This coupon is for first orders only.");

  const base = c.categorySlug
    ? lines.filter((l) => l.categorySlug === c.categorySlug).reduce((s, l) => s + l.lineTotal, 0)
    : goods;
  if (base <= 0) return fail("No item in your cart qualifies for this coupon.");

  let discount = c.type === "PERCENT" ? Math.round((base * c.value) / 100) : c.value;
  if (c.maxDiscount !== null) discount = Math.min(discount, c.maxDiscount);
  return { ok: true, discount: Math.min(discount, base) };
}

/** Split a discount over lines in proportion to their value; the shares always add up exactly. */
export function allocate(amount: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (amount <= 0 || sum <= 0) return weights.map(() => 0);
  const shares = weights.map((w) => Math.floor((amount * w) / sum));
  let left = amount - shares.reduce((a, b) => a + b, 0);
  for (let i = 0; left > 0; i = (i + 1) % weights.length) {
    if (weights[i]! > 0) {
      shares[i]! += 1;
      left--;
    }
  }
  return shares;
}

/** Tax included in a GST-inclusive amount (BR-GST). */
export function includedGst(rupees: number, ratePct: number) {
  const gross = rupees * 100;
  const taxablePaise = Math.round(gross / (1 + ratePct / 100));
  return { taxablePaise, gstPaise: gross - taxablePaise };
}

export function priceCart(
  input: PriceLine[],
  settings: StoreSettings,
  opts: { coupon?: CouponRule | null; usage?: CouponUsage; now?: Date } = {},
): PricedCart {
  const base = input.map((l) => {
    const unitPrice = tierUnitPrice(l.price, l.tiers, l.qty);
    return { ...l, tierPct: tierPct(l.tiers, l.qty), unitPrice, lineTotal: unitPrice * l.qty };
  });
  const subtotal = base.reduce((s, l) => s + l.price * l.qty, 0);
  const goods = base.reduce((s, l) => s + l.lineTotal, 0);

  const coupon = opts.coupon
    ? evaluateCoupon(
        opts.coupon,
        base,
        opts.usage ?? { total: 0, byUser: 0, userOrders: 0 },
        opts.now ?? new Date(),
      )
    : null;
  const couponDiscount = coupon?.ok ? coupon.discount : 0;
  const category = opts.coupon?.categorySlug;
  const shares = allocate(
    couponDiscount,
    base.map((l) => (category && l.categorySlug !== category ? 0 : l.lineTotal)),
  );

  const lines: PricedLine[] = base.map((l, i) => ({
    ...l,
    couponShare: shares[i]!,
    ...includedGst(l.lineTotal - shares[i]!, l.gstRatePct),
  }));

  // Free shipping is judged on the subtotal after discounts (BR-SHP).
  const free = goods - couponDiscount >= settings.freeShippingThreshold;
  const shippingFee = lines.length && !free ? settings.flatShippingFee : 0;
  const hazmatFee = !free && lines.some((l) => l.isHazmat) ? settings.hazmatFee : 0;
  const fees = includedGst(shippingFee + hazmatFee, settings.defaultGstRatePct);

  return {
    lines,
    subtotal,
    tierDiscount: subtotal - goods,
    couponDiscount,
    shippingFee,
    hazmatFee,
    total: goods - couponDiscount + shippingFee + hazmatFee,
    taxablePaise: lines.reduce((s, l) => s + l.taxablePaise, fees.taxablePaise),
    gstPaise: lines.reduce((s, l) => s + l.gstPaise, fees.gstPaise),
    coupon,
  };
}

/** "Add 6 more to unlock 5% bulk discount" (FR-CRT-03), shown only when the next tier is close. */
export function upsellHint(tiers: Tier[], qty: number, stock: number): string | null {
  const next = [...tiers]
    .sort((a, b) => a.minQty - b.minQty)
    .find((t) => t.minQty > qty && t.discountPct > tierPct(tiers, qty));
  if (!next || next.minQty > stock) return null;
  const need = next.minQty - qty;
  if (need > Math.ceil(next.minQty * 0.6)) return null;
  return `Add ${need} more to unlock ${next.discountPct}% bulk discount`;
}

/** CGST + SGST inside Roy's state, IGST elsewhere (BR-GST). */
export function splitGst(gstPaise: number, shipState: string, homeState: string) {
  if (shipState.trim().toLowerCase() !== homeState.trim().toLowerCase())
    return { igstPaise: gstPaise, cgstPaise: 0, sgstPaise: 0 };
  const cgstPaise = Math.floor(gstPaise / 2);
  return { igstPaise: 0, cgstPaise, sgstPaise: gstPaise - cgstPaise };
}
