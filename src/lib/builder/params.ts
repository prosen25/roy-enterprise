/** Builder configurations as validated input: server actions and shareable query strings. */
import { z } from "zod";
import {
  BMS_RATINGS,
  BMS_TYPES,
  CASINGS,
  closestSpec,
  CONNECTORS,
  DEFAULT_SPEC,
  PACK_LIMITS,
  type BuilderCell,
  type PackPricing,
  type PackSpec,
} from "@/lib/battery-math/pack";

const int = (min: number, max: number) => z.number().int().min(min).max(max);

/** Unknown keys (a price, say) are dropped: the browser only describes the pack. */
export const packSpecSchema = z.object({
  cell: z.string().min(1).max(60),
  series: int(...PACK_LIMITS.series),
  parallel: int(...PACK_LIMITS.parallel),
  targetA: z.number().positive().max(2000),
  bmsA: int(BMS_RATINGS[0], BMS_RATINGS[BMS_RATINGS.length - 1]!),
  bmsType: z.enum(BMS_TYPES),
  casing: z.enum(CASINGS),
  connector: z.enum(CONNECTORS),
});

type Query = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const positive = (v: string | string[] | undefined) => {
  const n = Number(one(v));
  return Number.isFinite(n) && n > 0 && n <= 10_000 ? n : null;
};

export const specToQuery = (s: PackSpec) =>
  new URLSearchParams({
    cell: s.cell,
    s: String(s.series),
    p: String(s.parallel),
    cur: String(s.targetA),
    bms: String(s.bmsA),
    bt: s.bmsType,
    case: s.casing,
    con: s.connector,
  }).toString();

/**
 * The starting configuration for `/pack-builder`: an exact one (`cell`, `s`, `p`…), the closest to a
 * requirement (`v`, `ah`, `a`, `chem` from the Finder or a product page), or the default.
 */
export function specFromQuery(q: Query, cells: BuilderCell[], pricing: PackPricing): PackSpec {
  const fallback = cells.some((c) => c.code === DEFAULT_SPEC.cell)
    ? DEFAULT_SPEC
    : { ...DEFAULT_SPEC, cell: cells[0]?.code ?? DEFAULT_SPEC.cell };

  const exact = packSpecSchema.safeParse({
    cell: one(q.cell),
    series: Number(one(q.s)),
    parallel: Number(one(q.p)),
    targetA: Number(one(q.cur)),
    bmsA: Number(one(q.bms)),
    bmsType: one(q.bt),
    casing: one(q.case),
    connector: one(q.con),
  });
  if (exact.success && cells.some((c) => c.code === exact.data.cell)) return exact.data;

  const voltageV = positive(q.v);
  const capacityAh = positive(q.ah);
  if (!voltageV || !capacityAh) return fallback;
  const chem = one(q.chem);
  return closestSpec(
    {
      voltageV,
      capacityAh,
      currentA: positive(q.a) ?? 0,
      chemistry: chem === "NMC" || chem === "LFP" ? chem : undefined,
    },
    cells,
    pricing,
    fallback,
  );
}
