/** Filters, facets and sorting (FR-CAT-02/03). Pure functions over `CatalogProduct[]`; state lives in the URL. */
import type { CatalogProduct } from "@/lib/catalog/types";
import type { SortKey } from "@/lib/catalog/taxonomy";

export type Filters = {
  category: string[];
  application: string[];
  chemistry: string[];
  voltage: number[];
  cellFormat: string[];
  connector: string[];
  certification: string[];
  capacityMin?: number;
  capacityMax?: number;
  energyMin?: number;
  energyMax?: number;
  dischargeMin?: number;
  dischargeMax?: number;
  priceMin?: number;
  priceMax?: number;
  cycleMin?: number;
  warrantyMinYears?: number;
  bms?: boolean;
  smartBms?: boolean;
  inStock?: boolean;
};

export const emptyFilters = (): Filters => ({
  category: [],
  application: [],
  chemistry: [],
  voltage: [],
  cellFormat: [],
  connector: [],
  certification: [],
});

/** URL parameter names for each filter. */
export const PARAM = {
  category: "category",
  application: "application",
  chemistry: "chemistry",
  voltage: "voltage",
  cellFormat: "cellFormat",
  connector: "connector",
  certification: "cert",
  capacityMin: "capMin",
  capacityMax: "capMax",
  energyMin: "whMin",
  energyMax: "whMax",
  dischargeMin: "aMin",
  dischargeMax: "aMax",
  priceMin: "priceMin",
  priceMax: "priceMax",
  cycleMin: "cycles",
  warrantyMinYears: "warranty",
  bms: "bms",
  smartBms: "smartBms",
  inStock: "inStock",
} as const;

type RawParams = Record<string, string | string[] | undefined>;

function list(raw: string | string[] | undefined): string[] {
  const arr = Array.isArray(raw) ? raw : raw === undefined ? [] : [raw];
  return arr
    .flatMap((v) => v.split(","))
    .map((v) => v.trim())
    .filter(Boolean);
}
function one(raw: string | string[] | undefined): string | undefined {
  return Array.isArray(raw) ? raw[0] : raw;
}
function numParam(raw: string | string[] | undefined): number | undefined {
  const v = one(raw);
  if (v === undefined || v.trim() === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}
const flag = (raw: string | string[] | undefined) => {
  const v = one(raw);
  return v === "1" || v === "true" ? true : undefined;
};

/** Read filters from URL query parameters. Unknown or malformed values are ignored. */
export function parseFilters(params: RawParams): Filters {
  const f = emptyFilters();
  f.category = list(params[PARAM.category]);
  f.application = list(params[PARAM.application]);
  f.chemistry = list(params[PARAM.chemistry]).map((s) => s.toUpperCase());
  f.voltage = list(params[PARAM.voltage])
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 0);
  f.cellFormat = list(params[PARAM.cellFormat]);
  f.connector = list(params[PARAM.connector]);
  f.certification = list(params[PARAM.certification]);
  for (const k of [
    "capacityMin",
    "capacityMax",
    "energyMin",
    "energyMax",
    "dischargeMin",
    "dischargeMax",
    "priceMin",
    "priceMax",
    "cycleMin",
    "warrantyMinYears",
  ] as const) {
    const v = numParam(params[PARAM[k]]);
    if (v !== undefined) f[k] = v;
  }
  f.bms = flag(params[PARAM.bms]);
  f.smartBms = flag(params[PARAM.smartBms]);
  f.inStock = flag(params[PARAM.inStock]);
  return f;
}

/** Combine two filter sets: lists are unioned, ranges tightened, flags OR-ed. */
export function mergeFilters(a: Filters, b: Partial<Filters>): Filters {
  const out = { ...a };
  for (const k of [
    "category",
    "application",
    "chemistry",
    "cellFormat",
    "connector",
    "certification",
  ] as const) {
    out[k] = Array.from(new Set([...a[k], ...(b[k] ?? [])]));
  }
  out.voltage = Array.from(new Set([...a.voltage, ...(b.voltage ?? [])]));
  for (const k of [
    "capacityMin",
    "energyMin",
    "dischargeMin",
    "priceMin",
    "cycleMin",
    "warrantyMinYears",
  ] as const) {
    const x = [a[k], b[k]].filter((v): v is number => v !== undefined);
    if (x.length) out[k] = Math.max(...x);
  }
  for (const k of ["capacityMax", "energyMax", "dischargeMax", "priceMax"] as const) {
    const x = [a[k], b[k]].filter((v): v is number => v !== undefined);
    if (x.length) out[k] = Math.min(...x);
  }
  out.bms = a.bms || b.bms || undefined;
  out.smartBms = a.smartBms || b.smartBms || undefined;
  out.inStock = a.inStock || b.inStock || undefined;
  return out;
}

export type FacetKey =
  | "category"
  | "application"
  | "chemistry"
  | "voltage"
  | "cellFormat"
  | "connector"
  | "certification"
  | "capacity"
  | "energy"
  | "discharge"
  | "price"
  | "cycles"
  | "warranty"
  | "bms"
  | "smartBms"
  | "inStock";

const inRange = (v: number | null, min?: number, max?: number) => {
  if (min === undefined && max === undefined) return true;
  if (v === null) return false;
  return (min === undefined || v >= min) && (max === undefined || v <= max);
};
const sameNum = (a: number, b: number) => Math.abs(a - b) < 0.001;

/** Does `p` satisfy every filter, ignoring the facet named in `except`? */
export function matches(p: CatalogProduct, f: Filters, except?: FacetKey): boolean {
  if (except !== "category" && f.category.length && !f.category.includes(p.categorySlug))
    return false;
  if (
    except !== "application" &&
    f.application.length &&
    !p.applications.some((a) => f.application.includes(a))
  )
    return false;
  if (
    except !== "chemistry" &&
    f.chemistry.length &&
    !(p.chemistry && f.chemistry.includes(p.chemistry))
  )
    return false;
  if (
    except !== "voltage" &&
    f.voltage.length &&
    !(p.nominalVoltage !== null && f.voltage.some((v) => sameNum(v, p.nominalVoltage!)))
  )
    return false;
  if (
    except !== "cellFormat" &&
    f.cellFormat.length &&
    !(p.cellFormat && f.cellFormat.includes(p.cellFormat))
  )
    return false;
  if (
    except !== "connector" &&
    f.connector.length &&
    !(p.connector && f.connector.includes(p.connector))
  )
    return false;
  if (
    except !== "certification" &&
    f.certification.length &&
    !p.certifications.some((c) => f.certification.includes(c))
  )
    return false;
  if (except !== "capacity" && !inRange(p.capacityAh, f.capacityMin, f.capacityMax)) return false;
  if (except !== "energy" && !inRange(p.energyWh, f.energyMin, f.energyMax)) return false;
  if (except !== "discharge" && !inRange(p.contDischargeA, f.dischargeMin, f.dischargeMax))
    return false;
  if (except !== "price") {
    // "Price on request" products have no price and drop out of any price filter.
    if ((f.priceMin !== undefined || f.priceMax !== undefined) && p.priceOnRequest) return false;
    if (!inRange(p.price, f.priceMin, f.priceMax)) return false;
  }
  if (
    except !== "cycles" &&
    f.cycleMin !== undefined &&
    !(p.cycleLife !== null && p.cycleLife >= f.cycleMin)
  )
    return false;
  if (
    except !== "warranty" &&
    f.warrantyMinYears !== undefined &&
    p.warrantyMonths < f.warrantyMinYears * 12
  )
    return false;
  if (except !== "bms" && f.bms && p.bmsIncluded !== true) return false;
  if (except !== "smartBms" && f.smartBms && p.bmsType !== "SMART_BT") return false;
  if (except !== "inStock" && f.inStock && p.stock <= 0) return false;
  return true;
}

export const applyFilters = (products: CatalogProduct[], f: Filters) =>
  products.filter((p) => matches(p, f));

export type FacetOption = { value: string; count: number; selected: boolean };
export type Range = { min: number; max: number } | null;

export type Facets = {
  category: FacetOption[];
  application: FacetOption[];
  chemistry: FacetOption[];
  voltage: FacetOption[];
  cellFormat: FacetOption[];
  connector: FacetOption[];
  certification: FacetOption[];
  capacity: Range;
  energy: Range;
  discharge: Range;
  price: Range;
  cycles: FacetOption[];
  warranty: FacetOption[];
  bms: number;
  smartBms: number;
  inStock: number;
};

const CYCLE_STEPS = [1000, 2000, 3000, 4000];
const WARRANTY_STEPS = [1, 2, 3, 5];

function optionsFor(
  scope: CatalogProduct[],
  f: Filters,
  key: FacetKey,
  values: (p: CatalogProduct) => (string | number)[],
  selected: (string | number)[],
): FacetOption[] {
  const counts = new Map<string, number>();
  for (const p of scope) {
    for (const v of new Set(values(p).map(String))) {
      if (!counts.has(v)) counts.set(v, 0);
    }
  }
  // Counts: products matching every *other* filter, so choosing one option doesn't hide its siblings.
  for (const p of scope) {
    if (!matches(p, f, key)) continue;
    for (const v of new Set(values(p).map(String))) counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  const sel = new Set(selected.map(String));
  return [...counts.entries()]
    .filter(([v, c]) => c > 0 || sel.has(v))
    .map(([value, count]) => ({ value, count, selected: sel.has(value) }))
    .sort((a, b) =>
      Number.isNaN(Number(a.value))
        ? a.value.localeCompare(b.value)
        : Number(a.value) - Number(b.value),
    );
}

function rangeFor(scope: CatalogProduct[], get: (p: CatalogProduct) => number | null): Range {
  const vals = scope.map(get).filter((v): v is number => v !== null);
  if (new Set(vals).size < 2) return null;
  return { min: Math.min(...vals), max: Math.max(...vals) };
}

/**
 * Facet options and counts for `scope` (the products of the current page before filtering).
 * Only facets relevant to the products shown have options (FR-CAT-03).
 */
export function buildFacets(scope: CatalogProduct[], f: Filters): Facets {
  const priced = scope.filter((p) => !p.priceOnRequest);
  const cycles = CYCLE_STEPS.map((step) => ({
    value: String(step),
    count: scope.filter(
      (p) => matches(p, f, "cycles") && p.cycleLife !== null && p.cycleLife >= step,
    ).length,
    selected: f.cycleMin === step,
  })).filter((o) => o.count > 0 || o.selected);
  const warranty = WARRANTY_STEPS.map((yrs) => ({
    value: String(yrs),
    count: scope.filter((p) => matches(p, f, "warranty") && p.warrantyMonths >= yrs * 12).length,
    selected: f.warrantyMinYears === yrs,
  })).filter((o) => o.count > 0 || o.selected);
  return {
    category: optionsFor(scope, f, "category", (p) => [p.categorySlug], f.category),
    application: optionsFor(scope, f, "application", (p) => p.applications, f.application),
    chemistry: optionsFor(
      scope,
      f,
      "chemistry",
      (p) => (p.chemistry ? [p.chemistry] : []),
      f.chemistry,
    ),
    voltage: optionsFor(
      scope,
      f,
      "voltage",
      (p) => (p.nominalVoltage !== null ? [p.nominalVoltage] : []),
      f.voltage,
    ),
    cellFormat: optionsFor(
      scope,
      f,
      "cellFormat",
      (p) => (p.cellFormat ? [p.cellFormat] : []),
      f.cellFormat,
    ),
    connector: optionsFor(
      scope,
      f,
      "connector",
      (p) => (p.connector ? [p.connector] : []),
      f.connector,
    ),
    certification: optionsFor(scope, f, "certification", (p) => p.certifications, f.certification),
    capacity: rangeFor(scope, (p) => p.capacityAh),
    energy: rangeFor(scope, (p) => p.energyWh),
    discharge: rangeFor(scope, (p) => p.contDischargeA),
    price: rangeFor(priced, (p) => p.price),
    cycles,
    warranty,
    bms: scope.filter((p) => matches(p, f, "bms") && p.bmsIncluded === true).length,
    smartBms: scope.filter((p) => matches(p, f, "smartBms") && p.bmsType === "SMART_BT").length,
    inStock: scope.filter((p) => matches(p, f, "inStock") && p.stock > 0).length,
  };
}

export function parseSort(raw: string | string[] | undefined): SortKey {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const ok: SortKey[] = [
    "relevance",
    "price-asc",
    "price-desc",
    "capacity-desc",
    "newest",
    "rating",
  ];
  return ok.includes(v as SortKey) ? (v as SortKey) : "relevance";
}

const byName = (a: CatalogProduct, b: CatalogProduct) => a.name.localeCompare(b.name);
/** "Price on request" sorts after priced products in either direction. */
const priceVal = (p: CatalogProduct, dir: 1 | -1) => (p.priceOnRequest ? Infinity : p.price * dir);

export function sortProducts(
  products: CatalogProduct[],
  sort: SortKey,
  scores?: Map<string, number>,
): CatalogProduct[] {
  const arr = [...products];
  switch (sort) {
    case "price-asc":
      return arr.sort((a, b) => priceVal(a, 1) - priceVal(b, 1) || byName(a, b));
    case "price-desc":
      return arr.sort((a, b) => priceVal(a, -1) - priceVal(b, -1) || byName(a, b));
    case "capacity-desc":
      return arr.sort((a, b) => (b.capacityAh ?? -1) - (a.capacityAh ?? -1) || byName(a, b));
    case "newest":
      return arr.sort((a, b) => b.createdAt - a.createdAt || byName(a, b));
    case "rating":
      return arr.sort(
        (a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount || byName(a, b),
      );
    default:
      return arr.sort(
        (a, b) =>
          (scores?.get(b.id) ?? 0) - (scores?.get(a.id) ?? 0) ||
          Number(b.isFeatured) - Number(a.isFeatured) ||
          b.ratingCount - a.ratingCount ||
          byName(a, b),
      );
  }
}

/** Serialise filters back to URL params (used to build links and the filter form). */
export function filtersToParams(f: Filters): URLSearchParams {
  const sp = new URLSearchParams();
  const multi: [keyof typeof PARAM, (string | number)[]][] = [
    ["category", f.category],
    ["application", f.application],
    ["chemistry", f.chemistry],
    ["voltage", f.voltage],
    ["cellFormat", f.cellFormat],
    ["connector", f.connector],
    ["certification", f.certification],
  ];
  for (const [k, vals] of multi) for (const v of vals) sp.append(PARAM[k], String(v));
  for (const k of [
    "capacityMin",
    "capacityMax",
    "energyMin",
    "energyMax",
    "dischargeMin",
    "dischargeMax",
    "priceMin",
    "priceMax",
    "cycleMin",
    "warrantyMinYears",
  ] as const) {
    if (f[k] !== undefined) sp.set(PARAM[k], String(f[k]));
  }
  if (f.bms) sp.set(PARAM.bms, "1");
  if (f.smartBms) sp.set(PARAM.smartBms, "1");
  if (f.inStock) sp.set(PARAM.inStock, "1");
  return sp;
}
