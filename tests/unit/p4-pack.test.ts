import { describe, expect, it } from "vitest";
import {
  autoBmsRating,
  clampCounts,
  closestSpec,
  computePack,
  countsForTarget,
  DEFAULT_PRICING,
  DEFAULT_SPEC,
  packName,
  packSummary,
  standardReasons,
  type BuilderCell,
  type PackSpec,
} from "@/lib/battery-math/pack";
import { packSpecSchema, specFromQuery, specToQuery } from "@/lib/builder/params";
import { paymentOptions } from "@/lib/orders/payment-methods";

const cell = (
  code: string,
  chemistry: "NMC" | "LFP",
  nominalV: number,
  capacityAh: number,
  maxA: number,
  weightG: number,
  costRupees: number,
  prismatic = false,
): BuilderCell => ({
  code,
  name: code,
  chemistry,
  prismatic,
  nominalV,
  capacityAh,
  maxA,
  weightG,
  costRupees,
  widthMm: prismatic ? 29 : 21,
  depthMm: prismatic ? 148 : 21,
  heightMm: prismatic ? 130 : 70,
});

const NMC = cell("21700-nmc-5000", "NMC", 3.6, 5, 15, 70, 320);
const LFP = cell("32700-lfp-6000", "LFP", 3.2, 6, 18, 145, 260);
const PRISM = cell("prismatic-lfp-50", "LFP", 3.2, 50, 50, 1050, 2300, true);
const CELLS = [NMC, LFP, PRISM];

const spec = (over: Partial<PackSpec> = {}): PackSpec => ({ ...DEFAULT_SPEC, ...over });
const build = (over: Partial<PackSpec> = {}, c = NMC) =>
  computePack(spec({ cell: c.code, ...over }), c, DEFAULT_PRICING);

describe("p4: computePack (SPEC §6.3)", () => {
  const acceptance = build({ targetA: 40, bmsA: 40, connector: "XT90" });

  it("matches the acceptance example: 21700 13S6P, 40 A, ABS, XT90", () => {
    expect(acceptance).toMatchObject({
      nominalV: 46.8,
      capacityAh: 30,
      energyWh: 1404,
      maxContinuousA: 40, // limited by the BMS; the cells allow 90 A
      maxV: 54.6,
      minV: 39,
      cells: 78,
      standard: true,
      errors: [],
    });
    expect(acceptance.weightKg).toBeCloseTo(6.3, 1);
  });

  it("prices it by the formula", () => {
    const parts =
      78 * 320 + // cells
      (600 + 40 * 13) * 1.3 + // 40 A BMS
      1200 + // ABS
      150 + // XT90
      (500 + 15 * 78); // assembly
    expect(acceptance.unitPrice).toBe(Math.round((parts * 1.2 * 1.18) / 10) * 10);
    expect(acceptance.unitPrice).toBe(41_680);
  });

  it("adds the Smart BMS, aluminium casing and connector costs", () => {
    const base = build({ casing: "HEAT_SHRINK" });
    const smart = build({ casing: "HEAT_SHRINK", bmsType: "SMART_BT" });
    expect(smart.unitPrice - base.unitPrice).toBeCloseTo(1200 * 1.2 * 1.18, -1.2);
    const alu = build({ casing: "ALUMINIUM" });
    expect(alu.unitPrice).toBeGreaterThan(build({ casing: "ABS" }).unitPrice);
    expect(alu.weightKg).toBeCloseTo((78 * 70 * 1.25) / 1000, 2);
  });

  it("estimates size: a grid for cylindrical cells, a row for prismatic", () => {
    expect(build().sizeMm).toEqual({ length: 9 * 21 + 20, width: 9 * 21 + 20, height: 90 });
    expect(build({ series: 16, parallel: 1 }, PRISM).sizeMm).toEqual({
      length: 16 * 29 + 20,
      width: 168,
      height: 150,
    });
  });

  it("chooses the smallest BMS that covers the current, or a larger one if picked", () => {
    expect([1, 30, 31, 60, 101, 999].map(autoBmsRating)).toEqual([30, 30, 40, 60, 150, 150]);
    expect(build({ targetA: 35, bmsA: 30 }).bmsA).toBe(40);
    expect(build({ targetA: 35, bmsA: 100 }).bmsA).toBe(100);
    // The cells, not the BMS, are the limit here.
    expect(build({ parallel: 1, targetA: 10, bmsA: 100 }).maxContinuousA).toBe(15);
  });

  it("describes the pack", () => {
    const s = spec({ targetA: 40, connector: "XT90", bmsType: "SMART_BT" });
    const built = computePack(s, NMC, DEFAULT_PRICING);
    expect(packName(s, built, NMC)).toBe("Custom pack 46.8 V 30 Ah NMC (13S6P)");
    expect(packSummary(s, built, NMC)).toBe(
      "21700-nmc-5000 · 40 A Smart Bluetooth BMS · ABS enclosure · XT90",
    );
  });
});

describe("p4: validation and limits", () => {
  it("has hard limits for S, P and S × P", () => {
    expect(clampCounts(0, 0)).toEqual({ series: 1, parallel: 1 });
    expect(clampCounts(30, 30)).toEqual({ series: 24, parallel: 16 }); // 24 × 16 = 384
    expect(clampCounts(20, 20)).toEqual({ series: 20, parallel: 20 });
    expect(build({ series: 25 }).errors).toEqual(["Series count must be between 1 and 24."]);
    expect(build({ parallel: 21 }).errors).toEqual(["Parallel count must be between 1 and 20."]);
    expect(build({ series: 24, parallel: 17 }).errors).toContain(
      "A pack can have at most 400 cells.",
    );
  });

  it("rejects more current than the parallel cells can give", () => {
    const error = "Add more parallel cells or choose a higher-current cell.";
    expect(build({ parallel: 2, targetA: 30 }).errors).toEqual([]);
    expect(build({ parallel: 2, targetA: 31 }).errors).toContain(error);
    expect(build({ parallel: 20, targetA: 200 }).errors).toContain(
      "No BMS is available above 150 A.",
    );
    expect(build({ targetA: 0 }).errors).toContain("Enter the continuous current you need.");
  });

  it("rejects more than 4 prismatic cells in parallel", () => {
    expect(build({ series: 16, parallel: 4 }, PRISM).errors).toEqual([]);
    expect(build({ series: 16, parallel: 5 }, PRISM).errors).toEqual([
      "Prismatic cells allow at most 4 in parallel.",
    ]);
  });
});

describe("p4: standard vs non-standard", () => {
  const ok = { nominalV: 48, cells: 200, bmsA: 100, energyWh: 5000 };

  it("is standard on every boundary", () => {
    expect(standardReasons(ok)).toEqual([]);
  });

  it("counts 51.2 V as 48 V and 25.6 V as 24 V", () => {
    expect(standardReasons({ ...ok, nominalV: 51.2 })).toEqual([]);
    expect(standardReasons({ ...ok, nominalV: 25.6 })).toEqual([]);
    expect(build({ series: 16, parallel: 6 }, LFP).standard).toBe(true);
  });

  it("is non-standard just past each limit", () => {
    expect(standardReasons({ ...ok, energyWh: 5001 })).toEqual(["More than 5,000 Wh"]);
    expect(standardReasons({ ...ok, cells: 201 })).toEqual(["More than 200 cells"]);
    expect(standardReasons({ ...ok, bmsA: 150 })).toEqual(["BMS above 100 A"]);
    expect(standardReasons({ ...ok, nominalV: 96 })[0]).toContain("96 V is not a");
    expect(build({ series: 24, parallel: 5 }).standard).toBe(false); // 86.4 V
  });
});

describe("p4: target mode, pre-fill and links", () => {
  it("turns a target voltage and capacity into S and P", () => {
    expect(countsForTarget(48, 30, NMC)).toEqual({ series: 13, parallel: 6 });
    expect(countsForTarget(48, 30, LFP)).toEqual({ series: 16, parallel: 5 }); // 51.2 V
    expect(countsForTarget(51.2, 100, PRISM)).toEqual({ series: 16, parallel: 2 });
    expect(countsForTarget(22.2, 16, NMC)).toEqual({ series: 6, parallel: 4 });
  });

  it("finds the closest buildable, standard configuration", () => {
    const target = { voltageV: 48, capacityAh: 30, currentA: 26 };
    const nmc = closestSpec({ ...target, chemistry: "NMC" }, CELLS, DEFAULT_PRICING);
    expect(nmc).toMatchObject({ cell: NMC.code, series: 13, parallel: 6, targetA: 26, bmsA: 30 });
    const lfp = closestSpec({ ...target, chemistry: "LFP" }, CELLS, DEFAULT_PRICING);
    expect(lfp).toMatchObject({ cell: LFP.code, series: 16, parallel: 5 });
    // High current forces extra parallel cells.
    const strong = closestSpec(
      { voltageV: 48, capacityAh: 5, currentA: 60, chemistry: "NMC" },
      CELLS,
      DEFAULT_PRICING,
    );
    expect(strong.parallel).toBe(4);
    expect(closestSpec(target, [], DEFAULT_PRICING)).toEqual(DEFAULT_SPEC);
  });

  it("round-trips a configuration through the query string", () => {
    const s = spec({ series: 10, parallel: 3, targetA: 25, casing: "ALUMINIUM", connector: "M8" });
    const query = Object.fromEntries(new URLSearchParams(specToQuery(s)));
    expect(specFromQuery(query, CELLS, DEFAULT_PRICING)).toEqual(s);
  });

  it("pre-fills from a requirement and ignores nonsense", () => {
    const filled = specFromQuery({ v: "51.2", ah: "100", chem: "LFP" }, CELLS, DEFAULT_PRICING);
    expect(filled.series).toBe(16);
    expect(specFromQuery({ v: "abc", ah: "-1" }, CELLS, DEFAULT_PRICING)).toEqual(DEFAULT_SPEC);
    expect(specFromQuery({ cell: "nope", s: "99" }, CELLS, DEFAULT_PRICING)).toEqual(DEFAULT_SPEC);
  });

  it("drops anything else the browser sends, such as a price", () => {
    const parsed = packSpecSchema.parse({ ...DEFAULT_SPEC, unitPrice: 1, price: 1 });
    expect(parsed).toEqual(DEFAULT_SPEC);
  });
});

describe("p4: payment", () => {
  it("has no Cash on Delivery for custom packs (BR-PAY)", () => {
    const input = { total: 5000, codAllowed: true, codLimit: 10_000 };
    const cod = (hasBuilderItems: boolean) =>
      paymentOptions({ ...input, hasBuilderItems }).find((o) => o.method === "COD")!;
    expect(cod(false).available).toBe(true);
    expect(cod(true)).toMatchObject({
      available: false,
      reason: "Not available for custom-built packs.",
    });
  });
});
