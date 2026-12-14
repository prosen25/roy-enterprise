/** Compatibility checker (SPEC §6.4). Computed rules, with manual overrides from `CompatibilityRule`. */
import { CELL_MAX_V, voltageClass } from "./voltage";

export type CompatProduct = {
  id: string;
  name: string;
  categorySlug: string;
  chemistry: string | null;
  cellFormat: string | null;
  nominalVoltage: number | null;
  capacityAh: number | null;
  seriesCount: number | null;
  contDischargeA: number | null;
  bmsIncluded: boolean | null;
  chargerOutputV: number | null;
  chargerCurrentA: number | null;
  controllerMaxA: number | null;
  motorPowerW: number | null;
};

export type ProductKind =
  "pack" | "charger" | "bms" | "controller" | "motor" | "cell" | "holder" | "strip" | "other";

export type CompatStatus = "ok" | "warn" | "no";
export type CompatResult = { status: CompatStatus; reason: string };
export type CompatRule = {
  productAId: string;
  productBId: string;
  compatible: boolean;
  reason: string;
};

const PACK_CATEGORIES = ["ev-battery-packs", "energy-storage", "specialty-portable"];
/** Conservative continuous rating of the 0.15 × 8 mm pure nickel strip. */
export const NICKEL_STRIP_A = 10;

export function productKind(p: CompatProduct): ProductKind {
  if (p.chargerOutputV !== null) return "charger";
  if (p.controllerMaxA !== null) return "controller";
  if (p.motorPowerW !== null) return "motor";
  if (p.categorySlug === "li-ion-cells") return "cell";
  if (p.categorySlug === "bms-electronics")
    return /\bBMS\b/i.test(p.name) && p.seriesCount !== null ? "bms" : "other";
  if (p.categorySlug === "accessories-diy") {
    if (/\bholder\b/i.test(p.name)) return "holder";
    return /\bnickel strip\b/i.test(p.name) ? "strip" : "other";
  }
  if (PACK_CATEGORIES.includes(p.categorySlug))
    return p.seriesCount !== null && p.nominalVoltage !== null && p.chemistry ? "pack" : "other";
  return "other";
}

const ok = (reason: string): CompatResult => ({ status: "ok", reason });
const warn = (reason: string): CompatResult => ({ status: "warn", reason });
const no = (reason: string): CompatResult => ({ status: "no", reason });

export const packMaxV = (p: CompatProduct) =>
  Math.round(p.seriesCount! * CELL_MAX_V[p.chemistry!]! * 100) / 100;

function charger(pack: CompatProduct, c: CompatProduct): CompatResult {
  if (c.chemistry !== pack.chemistry) return no("Chemistry mismatch");
  const maxV = packMaxV(pack);
  if (Math.abs(c.chargerOutputV! - maxV) > maxV * 0.01)
    return no(
      `Voltage mismatch: the battery charges to ${maxV} V, the charger gives ${c.chargerOutputV} V`,
    );
  if (pack.capacityAh === null || c.chargerCurrentA === null)
    return warn("Charging current could not be checked");
  if (c.chargerCurrentA > pack.capacityAh * 0.5)
    return no(
      `Charging current too high: ${c.chargerCurrentA} A into a ${pack.capacityAh} Ah battery`,
    );
  if (c.chargerCurrentA < pack.capacityAh * 0.1)
    return warn(`Slow charge: ${c.chargerCurrentA} A for a ${pack.capacityAh} Ah battery`);
  return ok(`Right voltage (${maxV} V) and charging current`);
}

function bms(pack: CompatProduct, b: CompatProduct): CompatResult {
  if (b.chemistry !== pack.chemistry) return no("Chemistry mismatch");
  if (b.seriesCount !== pack.seriesCount)
    return no(
      `Cell count mismatch: the battery is ${pack.seriesCount}S, the BMS is ${b.seriesCount}S`,
    );
  if ((b.contDischargeA ?? 0) < (pack.contDischargeA ?? 0))
    return no(`BMS rating ${b.contDischargeA} A is below the battery's ${pack.contDischargeA} A`);
  return ok(`Same chemistry and ${b.seriesCount}S, rated ${b.contDischargeA} A`);
}

/** Controllers and motor kits run on the pack's nominal system voltage. */
function drive(pack: CompatProduct, d: CompatProduct): CompatResult {
  const packClass = voltageClass(pack.nominalVoltage!);
  if (
    packClass === null ||
    d.nominalVoltage === null ||
    voltageClass(d.nominalVoltage) !== packClass
  )
    return no(
      `Voltage mismatch: ${d.nominalVoltage} V drive on a ${pack.nominalVoltage} V battery`,
    );
  const draw = d.controllerMaxA ?? Math.round((d.motorPowerW! / d.nominalVoltage) * 1.25 * 10) / 10;
  if (draw > (pack.contDischargeA ?? 0))
    return no(`Draws up to ${draw} A; the battery supplies ${pack.contDischargeA ?? 0} A`);
  return ok(`${packClass} V system, and the battery can supply ${draw} A`);
}

/** Holder or nickel strip with a cell. `parallel` is the P count when known. */
function cellPart(cell: CompatProduct, part: CompatProduct, parallel = 1): CompatResult {
  const format = cell.cellFormat?.replace(/^C/, "");
  if (productKind(part) === "holder") {
    return format && part.name.includes(format)
      ? ok(`Made for ${format} cells`)
      : no("Cell format mismatch");
  }
  if (!format || !/^\d+$/.test(format)) return no("Nickel strip is for cylindrical cells only");
  const strips = Math.max(1, Math.ceil(((cell.contDischargeA ?? 0) * parallel) / NICKEL_STRIP_A));
  return strips > 1
    ? warn(`Use ${strips} layers of strip to carry the cell's rated current`)
    : ok(`One strip (${NICKEL_STRIP_A} A) carries the cell's rated current`);
}

const RULES: Partial<
  Record<`${ProductKind}:${ProductKind}`, (a: CompatProduct, b: CompatProduct) => CompatResult>
> = {
  "pack:charger": charger,
  "pack:bms": bms,
  "pack:controller": drive,
  "pack:motor": drive,
  "cell:holder": cellPart,
  "cell:strip": cellPart,
};

/**
 * ✅ / ⚠️ / ❌ for a pair in either order, or null when the two products have no relationship.
 * A matching override (also in either order) wins over the computed rule.
 */
export function isCompatible(
  a: CompatProduct,
  b: CompatProduct,
  overrides: CompatRule[] = [],
): CompatResult | null {
  const rule = overrides.find(
    (r) =>
      (r.productAId === a.id && r.productBId === b.id) ||
      (r.productAId === b.id && r.productBId === a.id),
  );
  if (rule) return rule.compatible ? ok(rule.reason) : no(rule.reason);
  const forward = RULES[`${productKind(a)}:${productKind(b)}`];
  if (forward) return forward(a, b);
  const reverse = RULES[`${productKind(b)}:${productKind(a)}`];
  return reverse ? reverse(b, a) : null;
}

export type Pairing<P> = { product: P; result: CompatResult };

/** Every product related to `target`, with the verdict for each. */
export function pairings<P extends CompatProduct>(
  target: P,
  products: P[],
  overrides: CompatRule[] = [],
): Pairing<P>[] {
  const out: Pairing<P>[] = [];
  for (const product of products) {
    if (product.id === target.id) continue;
    const result = isCompatible(target, product, overrides);
    if (result) out.push({ product, result });
  }
  return out;
}

/**
 * "Frequently bought together" (FR-CAT-05): up to `limit` in-stock, fully compatible items, the
 * cheapest of each kind (a second charger is an alternative, not an add-on). A spare BMS is not suggested for a pack that already has one.
 */
export function boughtTogether<P extends CompatProduct & { stock: number; price: number }>(
  target: P,
  products: P[],
  overrides: CompatRule[] = [],
  limit = 3,
): P[] {
  const good = pairings(target, products, overrides)
    .filter((x) => x.result.status === "ok" && x.product.stock > 0)
    .map((x) => x.product)
    .filter((p) => !(target.bmsIncluded && productKind(p) === "bms"))
    .sort((a, b) => a.price - b.price);
  const kinds = new Set<ProductKind>();
  const first = good.filter((p) => !kinds.has(productKind(p)) && !!kinds.add(productKind(p)));
  return first.slice(0, limit);
}

export type CartMismatch = { productId: string; name: string; reason: string };

/** Chargers in the cart that fit none of the batteries in the same cart. */
export function cartMismatches(
  items: CompatProduct[],
  overrides: CompatRule[] = [],
): CartMismatch[] {
  const packs = items.filter((p) => productKind(p) === "pack");
  if (!packs.length) return [];
  return items
    .filter((p) => productKind(p) === "charger")
    .flatMap((c) => {
      const results = packs.map((p) => ({ pack: p, result: isCompatible(p, c, overrides)! }));
      if (results.some((r) => r.result.status !== "no")) return [];
      const { pack, result } = results[0]!;
      return [
        {
          productId: c.id,
          name: c.name,
          reason: `Does not match ${pack.name}. ${result.reason}.`,
        },
      ];
    });
}
