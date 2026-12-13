/** Compare table rows (FR-CAT-06): all attributes; empty rows hidden; differing rows flagged. */
import type { CatalogProduct } from "@/lib/catalog/types";
import { BMS_TYPE_LABEL, CELL_FORMAT_LABEL, CHEMISTRY_SHORT } from "@/lib/catalog/taxonomy";
import { formatINR } from "@/lib/catalog/price";

export type CompareRow = { label: string; values: string[]; differs: boolean };

const num = (v: number | null, unit: string) =>
  v === null ? "" : `${Number(v.toFixed(2))} ${unit}`;

const ROWS: { label: string; get: (p: CatalogProduct) => string }[] = [
  {
    label: "Price (incl. GST)",
    get: (p) => (p.priceOnRequest ? "On request" : formatINR(p.price)),
  },
  { label: "MRP", get: (p) => (p.priceOnRequest ? "" : formatINR(p.mrp)) },
  { label: "Category", get: (p) => p.categoryName },
  {
    label: "Chemistry",
    get: (p) => (p.chemistry ? (CHEMISTRY_SHORT[p.chemistry] ?? p.chemistry) : ""),
  },
  {
    label: "Cell format",
    get: (p) => (p.cellFormat ? (CELL_FORMAT_LABEL[p.cellFormat] ?? p.cellFormat) : ""),
  },
  { label: "Nominal voltage", get: (p) => num(p.nominalVoltage, "V") },
  { label: "Capacity", get: (p) => num(p.capacityAh, "Ah") },
  { label: "Energy", get: (p) => num(p.energyWh, "Wh") },
  { label: "Configuration", get: (p) => p.configuration ?? "" },
  { label: "Continuous discharge", get: (p) => num(p.contDischargeA, "A") },
  { label: "Peak discharge", get: (p) => num(p.peakDischargeA, "A") },
  { label: "Cycle life", get: (p) => (p.cycleLife === null ? "" : `${p.cycleLife} cycles`) },
  {
    label: "BMS included",
    get: (p) => (p.bmsIncluded === null ? "" : p.bmsIncluded ? "Yes" : "No"),
  },
  { label: "BMS type", get: (p) => (p.bmsType ? (BMS_TYPE_LABEL[p.bmsType] ?? p.bmsType) : "") },
  { label: "Charger output", get: (p) => num(p.chargerOutputV, "V") },
  { label: "Charger current", get: (p) => num(p.chargerCurrentA, "A") },
  { label: "Controller max current", get: (p) => num(p.controllerMaxA, "A") },
  { label: "Motor power", get: (p) => num(p.motorPowerW, "W") },
  { label: "Connector", get: (p) => p.connector ?? "" },
  { label: "Weight", get: (p) => num(p.weightKg, "kg") },
  {
    label: "Dimensions (L × W × H)",
    get: (p) =>
      p.lengthMm && p.widthMm && p.heightMm
        ? `${p.lengthMm} × ${p.widthMm} × ${p.heightMm} mm`
        : "",
  },
  {
    label: "Operating temperature",
    get: (p) =>
      p.tempMinC !== null && p.tempMaxC !== null ? `${p.tempMinC} to ${p.tempMaxC} °C` : "",
  },
  { label: "Certifications", get: (p) => p.certifications.join(", ") },
  {
    label: "Warranty",
    get: (p) =>
      p.warrantyMonths % 12 === 0 ? `${p.warrantyMonths / 12} yr` : `${p.warrantyMonths} months`,
  },
  {
    label: "Rating",
    get: (p) => (p.ratingCount ? `${p.ratingAvg.toFixed(1)} (${p.ratingCount})` : ""),
  },
  {
    label: "Availability",
    get: (p) =>
      p.stock <= 0 ? "Out of stock" : p.stock <= p.lowStockThreshold ? "Low stock" : "In stock",
  },
];

export function buildCompareRows(products: CatalogProduct[]): CompareRow[] {
  return ROWS.map(({ label, get }) => {
    const values = products.map(get);
    return { label, values, differs: new Set(values).size > 1 };
  }).filter((r) => r.values.some((v) => v !== "")); // hide rows empty for every product
}

export const MAX_COMPARE = 4;
