import type { CatalogProduct } from "@/lib/catalog/types";

export type VariantAttr = "voltage" | "capacity" | "connector" | "chemistry";

const GET: Record<VariantAttr, (p: CatalogProduct) => string> = {
  voltage: (p) => (p.nominalVoltage === null ? "" : String(p.nominalVoltage)),
  capacity: (p) => (p.capacityAh === null ? "" : String(p.capacityAh)),
  connector: (p) => p.connector ?? "",
  chemistry: (p) => p.chemistry ?? "",
};

/** Attributes that differ within a variant group; the selector shows only these (SPEC §3.2). */
export function differingAttrs(variants: CatalogProduct[]): VariantAttr[] {
  if (variants.length < 2) return [];
  return (Object.keys(GET) as VariantAttr[]).filter((a) => new Set(variants.map(GET[a])).size > 1);
}

const n = (v: number) => String(Number(v.toFixed(2)));

export function variantLabel(p: CatalogProduct, attrs: VariantAttr[]): string {
  const parts: string[] = [];
  for (const a of attrs) {
    if (a === "voltage" && p.nominalVoltage !== null) parts.push(`${n(p.nominalVoltage)} V`);
    if (a === "capacity" && p.capacityAh !== null) parts.push(`${n(p.capacityAh)} Ah`);
    if (a === "connector" && p.connector) parts.push(p.connector);
    if (a === "chemistry" && p.chemistry) parts.push(p.chemistry);
  }
  return parts.join(" · ") || p.name;
}

/** Variants ordered by capacity, then connector, so the selector reads low → high. */
export function sortVariants(variants: CatalogProduct[]): CatalogProduct[] {
  return [...variants].sort(
    (a, b) =>
      (a.nominalVoltage ?? 0) - (b.nominalVoltage ?? 0) ||
      (a.capacityAh ?? 0) - (b.capacityAh ?? 0) ||
      (a.connector ?? "").localeCompare(b.connector ?? ""),
  );
}
