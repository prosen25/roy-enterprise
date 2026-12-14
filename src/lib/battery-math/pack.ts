/**
 * Custom Pack Builder maths (SPEC §6.3 `computePack()`). Pure functions, used by the browser for the
 * live summary and by the server, which is the only source of prices.
 */
import { CELL_MAX_V, SYSTEM_VOLTAGES, voltageClass } from "./voltage";

export const BMS_RATINGS = [30, 40, 60, 100, 150] as const;
export type BmsRating = (typeof BMS_RATINGS)[number];

export const BMS_TYPES = ["STANDARD", "SMART_BT"] as const;
export const CASINGS = ["HEAT_SHRINK", "ABS", "ALUMINIUM"] as const;
export const CONNECTORS = ["XT60", "XT90", "SB50", "M8"] as const;
export type PackBmsType = (typeof BMS_TYPES)[number];
export type Casing = (typeof CASINGS)[number];
export type Connector = (typeof CONNECTORS)[number];

export const BMS_TYPE_LABELS: Record<PackBmsType, string> = {
  STANDARD: "Standard",
  SMART_BT: "Smart Bluetooth",
};
export const CASING_LABELS: Record<Casing, string> = {
  HEAT_SHRINK: "Heat-shrink (PVC)",
  ABS: "ABS enclosure",
  ALUMINIUM: "Aluminium enclosure",
};
export const CONNECTOR_LABELS: Record<Connector, string> = {
  XT60: "XT60",
  XT90: "XT90",
  SB50: "Anderson SB50",
  M8: "M8 bolt terminals",
};

export const PACK_LIMITS = { series: [1, 24], parallel: [1, 20], cells: 400 } as const;
export const PRISMATIC_MAX_PARALLEL = 4;
export const STANDARD_LIMITS = { cells: 200, bmsA: 100, energyWh: 5000 } as const;
export const PACK_LEAD_DAYS = 7;
/** V_min per series cell. */
const CELL_MIN_V: Record<string, number> = { NMC: 3.0, LFP: 2.5 };

export type BuilderCell = {
  /** Stable code, e.g. `21700-nmc-5000`. */
  code: string;
  name: string;
  chemistry: "NMC" | "LFP";
  prismatic: boolean;
  nominalV: number;
  capacityAh: number;
  maxA: number;
  weightG: number;
  costRupees: number;
  /** Cylindrical cells use the diameter for both width and depth. */
  widthMm: number;
  depthMm: number;
  heightMm: number;
};

export type PackPricing = {
  bmsBase: number;
  bmsPerSeries: number;
  bmsFactors: Record<`${BmsRating}`, number>;
  smartBms: number;
  casing: Record<Casing, number>;
  aluminiumPerCell: number;
  connector: Record<Connector, number>;
  assemblyBase: number;
  assemblyPerCell: number;
  marginPct: number;
  gstPct: number;
};

/** Seed values (SPEC §6.3); editable in `/admin/pack-builder`. */
export const DEFAULT_PRICING: PackPricing = {
  bmsBase: 600,
  bmsPerSeries: 40,
  bmsFactors: { "30": 1.0, "40": 1.3, "60": 1.7, "100": 2.4, "150": 3.0 },
  smartBms: 1200,
  casing: { HEAT_SHRINK: 150, ABS: 1200, ALUMINIUM: 2500 },
  aluminiumPerCell: 10,
  connector: { XT60: 80, XT90: 150, SB50: 350, M8: 120 },
  assemblyBase: 500,
  assemblyPerCell: 15,
  marginPct: 20,
  gstPct: 18,
};

export type PackSpec = {
  cell: string;
  series: number;
  parallel: number;
  /** Target continuous discharge. */
  targetA: number;
  /** Chosen BMS rating; raised to the smallest rating that covers the target. */
  bmsA: number;
  bmsType: PackBmsType;
  casing: Casing;
  connector: Connector;
};

export const DEFAULT_SPEC: PackSpec = {
  cell: "21700-nmc-5000",
  series: 13,
  parallel: 6,
  targetA: 30,
  bmsA: 30,
  bmsType: "STANDARD",
  casing: "ABS",
  connector: "XT60",
};

export type ComputedPack = {
  nominalV: number;
  maxV: number;
  minV: number;
  capacityAh: number;
  energyWh: number;
  cells: number;
  bmsA: number;
  maxContinuousA: number;
  weightKg: number;
  sizeMm: { length: number; width: number; height: number };
  /** Rupees, including GST. */
  unitPrice: number;
  /** Non-empty means the pack cannot be built. */
  errors: string[];
  /** Standard packs can be bought online; the others need a quote. */
  standard: boolean;
  nonStandardReasons: string[];
};

const round = (n: number, dp = 2) => Math.round(n * 10 ** dp) / 10 ** dp;

export const autoBmsRating = (targetA: number): number =>
  BMS_RATINGS.find((r) => r >= targetA) ?? BMS_RATINGS[BMS_RATINGS.length - 1]!;

export const effectiveBmsA = (spec: Pick<PackSpec, "targetA" | "bmsA">): number =>
  Math.max(autoBmsRating(spec.targetA), spec.bmsA);

export function standardReasons(p: {
  nominalV: number;
  cells: number;
  bmsA: number;
  energyWh: number;
}): string[] {
  const reasons: string[] = [];
  if (voltageClass(p.nominalV) === null)
    reasons.push(`${p.nominalV} V is not a ${SYSTEM_VOLTAGES.join(" / ")} V system`);
  if (p.cells > STANDARD_LIMITS.cells) reasons.push(`More than ${STANDARD_LIMITS.cells} cells`);
  if (p.bmsA > STANDARD_LIMITS.bmsA) reasons.push(`BMS above ${STANDARD_LIMITS.bmsA} A`);
  if (p.energyWh > STANDARD_LIMITS.energyWh)
    reasons.push(`More than ${STANDARD_LIMITS.energyWh.toLocaleString("en-IN")} Wh`);
  return reasons;
}

export function packErrors(spec: PackSpec, cell: BuilderCell): string[] {
  const errors: string[] = [];
  const { series: s, parallel: p } = spec;
  const [minS, maxS] = PACK_LIMITS.series;
  const [minP, maxP] = PACK_LIMITS.parallel;
  if (!Number.isInteger(s) || s < minS || s > maxS)
    errors.push(`Series count must be between ${minS} and ${maxS}.`);
  if (!Number.isInteger(p) || p < minP || p > maxP)
    errors.push(`Parallel count must be between ${minP} and ${maxP}.`);
  if (s * p > PACK_LIMITS.cells) errors.push(`A pack can have at most ${PACK_LIMITS.cells} cells.`);
  if (cell.prismatic && p > PRISMATIC_MAX_PARALLEL)
    errors.push(`Prismatic cells allow at most ${PRISMATIC_MAX_PARALLEL} in parallel.`);
  if (!(spec.targetA > 0)) errors.push("Enter the continuous current you need.");
  else if (spec.targetA > p * cell.maxA)
    errors.push("Add more parallel cells or choose a higher-current cell.");
  if (spec.targetA > BMS_RATINGS[BMS_RATINGS.length - 1]!)
    errors.push(`No BMS is available above ${BMS_RATINGS[BMS_RATINGS.length - 1]} A.`);
  return errors;
}

function price(spec: PackSpec, cell: BuilderCell, bmsA: number, pricing: PackPricing): number {
  const cells = spec.series * spec.parallel;
  const factor = pricing.bmsFactors[`${bmsA}` as `${BmsRating}`];
  const parts =
    cells * cell.costRupees +
    (pricing.bmsBase + pricing.bmsPerSeries * spec.series) * factor +
    (spec.bmsType === "SMART_BT" ? pricing.smartBms : 0) +
    pricing.casing[spec.casing] +
    (spec.casing === "ALUMINIUM" ? pricing.aluminiumPerCell * cells : 0) +
    pricing.connector[spec.connector] +
    pricing.assemblyBase +
    pricing.assemblyPerCell * cells;
  const gross = parts * (1 + pricing.marginPct / 100) * (1 + pricing.gstPct / 100);
  return Math.round(gross / 10) * 10;
}

/** Cylindrical cells sit in a near-square grid, prismatic cells in a row; 10 mm wall per side. */
function size(cells: number, cell: BuilderCell): ComputedPack["sizeMm"] {
  const columns = cell.prismatic ? cells : Math.ceil(Math.sqrt(cells));
  const rows = Math.ceil(cells / columns);
  return {
    length: Math.round(columns * cell.widthMm + 20),
    width: Math.round(rows * cell.depthMm + 20),
    height: Math.round(cell.heightMm + 20),
  };
}

export function computePack(spec: PackSpec, cell: BuilderCell, pricing: PackPricing): ComputedPack {
  const cells = spec.series * spec.parallel;
  const nominalV = round(spec.series * cell.nominalV);
  const capacityAh = round(spec.parallel * cell.capacityAh);
  const energyWh = Math.round(nominalV * capacityAh);
  const bmsA = effectiveBmsA(spec);
  const nonStandardReasons = standardReasons({ nominalV, cells, bmsA, energyWh });
  return {
    nominalV,
    maxV: round(spec.series * CELL_MAX_V[cell.chemistry]!),
    minV: round(spec.series * CELL_MIN_V[cell.chemistry]!),
    capacityAh,
    energyWh,
    cells,
    bmsA,
    maxContinuousA: Math.min(spec.parallel * cell.maxA, bmsA),
    weightKg: round((cells * cell.weightG * (spec.casing === "ALUMINIUM" ? 1.25 : 1.15)) / 1000),
    sizeMm: size(cells, cell),
    unitPrice: price(spec, cell, bmsA, pricing),
    errors: packErrors(spec, cell),
    standard: nonStandardReasons.length === 0,
    nonStandardReasons,
  };
}

const clamp = (n: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, n));

/** Keep S and P inside the hard limits (SPEC §6.3: the input cannot go beyond them). */
export function clampCounts(series: number, parallel: number) {
  const s = clamp(Math.round(series) || 1, PACK_LIMITS.series);
  const p = clamp(Math.round(parallel) || 1, PACK_LIMITS.parallel);
  return { series: s, parallel: Math.min(p, Math.floor(PACK_LIMITS.cells / s)) };
}

/**
 * "Target voltage / capacity" mode. LFP uses the usual series counts for a system voltage
 * (48 V → 16S, 51.2 V); other cases take the nearest count.
 */
export function countsForTarget(voltageV: number, capacityAh: number, cell: BuilderCell) {
  const system = voltageClass(voltageV);
  const series =
    cell.chemistry === "LFP" && system !== null ? system / 3 : voltageV / cell.nominalV;
  // The epsilon stops floating-point noise adding a whole parallel group.
  return clampCounts(series, Math.ceil(capacityAh / cell.capacityAh - 1e-9));
}

export type PackTarget = {
  voltageV: number;
  capacityAh: number;
  currentA: number;
  chemistry?: "NMC" | "LFP";
};

/**
 * The closest configuration to a requirement ("Customise this pack", Finder pre-fill): buildable
 * before not, standard before custom, then nearest energy, then price.
 */
export function closestSpec(
  target: PackTarget,
  cells: BuilderCell[],
  pricing: PackPricing,
  base: PackSpec = DEFAULT_SPEC,
): PackSpec {
  const matching = cells.filter((c) => !target.chemistry || c.chemistry === target.chemistry);
  const candidates = (matching.length ? matching : cells).map((cell) => {
    const targetA = Math.max(1, Math.round(target.currentA || base.targetA));
    const counts = countsForTarget(target.voltageV, target.capacityAh, cell);
    const parallel = clampCounts(
      counts.series,
      Math.max(counts.parallel, Math.ceil(targetA / cell.maxA)),
    ).parallel;
    const spec: PackSpec = {
      ...base,
      cell: cell.code,
      series: counts.series,
      parallel,
      targetA,
      bmsA: autoBmsRating(targetA),
    };
    const built = computePack(spec, cell, pricing);
    return {
      spec,
      built,
      gap: Math.abs(built.energyWh - target.voltageV * target.capacityAh),
    };
  });
  candidates.sort(
    (a, b) =>
      Number(a.built.errors.length > 0) - Number(b.built.errors.length > 0) ||
      Number(!a.built.standard) - Number(!b.built.standard) ||
      a.gap - b.gap ||
      a.built.unitPrice - b.built.unitPrice,
  );
  return candidates[0]?.spec ?? base;
}

export const packName = (spec: PackSpec, built: ComputedPack, cell: BuilderCell) =>
  `Custom pack ${built.nominalV} V ${built.capacityAh} Ah ${cell.chemistry} (${spec.series}S${spec.parallel}P)`;

export const packSummary = (spec: PackSpec, built: ComputedPack, cell: BuilderCell) =>
  [
    cell.name,
    `${built.bmsA} A ${BMS_TYPE_LABELS[spec.bmsType]} BMS`,
    CASING_LABELS[spec.casing],
    CONNECTOR_LABELS[spec.connector],
  ].join(" · ");
