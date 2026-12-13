/** Serialisable product shape used by listing, cards, compare and filters (no Prisma types). */
export type CatalogProduct = {
  id: string;
  slug: string;
  sku: string;
  name: string;
  categorySlug: string;
  categoryName: string;
  variantGroup: string | null;
  applications: string[];
  shortDescription: string;
  images: string[];
  price: number;
  mrp: number;
  priceOnRequest: boolean;
  stock: number;
  lowStockThreshold: number;
  warrantyMonths: number;
  isFeatured: boolean;
  isNew: boolean;
  isHazmat: boolean;
  ratingAvg: number;
  ratingCount: number;
  createdAt: number;
  chemistry: string | null;
  cellFormat: string | null;
  nominalVoltage: number | null;
  capacityAh: number | null;
  energyWh: number | null;
  configuration: string | null;
  seriesCount: number | null;
  contDischargeA: number | null;
  peakDischargeA: number | null;
  cycleLife: number | null;
  weightKg: number | null;
  lengthMm: number | null;
  widthMm: number | null;
  heightMm: number | null;
  connector: string | null;
  bmsIncluded: boolean | null;
  bmsType: string | null;
  tempMinC: number | null;
  tempMaxC: number | null;
  certifications: string[];
  chargerOutputV: number | null;
  chargerCurrentA: number | null;
  controllerMaxA: number | null;
  motorPowerW: number | null;
};

export type StockState = "out" | "low" | "in";
export function stockState(p: Pick<CatalogProduct, "stock" | "lowStockThreshold">): StockState {
  if (p.stock <= 0) return "out";
  return p.stock <= p.lowStockThreshold ? "low" : "in";
}
