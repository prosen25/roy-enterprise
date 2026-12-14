import { describe, expect, it } from "vitest";
import {
  applianceLoadW,
  backupProducts,
  backupSizing,
  backupVoltage,
  boughtTogether,
  cartMismatches,
  estimateRangeKm,
  finderRequirement,
  isCompatible,
  packMaxV,
  pairings,
  productKind,
  recommend,
  sameVoltage,
  vehicleVoltage,
  voltageClass,
  type CompatProduct,
  type FinderInput,
  type FinderProduct,
} from "@/lib/battery-math";

const vehicle = (over: Partial<Extract<FinderInput, { kind: "vehicle" }>> = {}): FinderInput => ({
  kind: "vehicle",
  use: "E_SCOOTER",
  motorW: 1000,
  rangeKm: 60,
  chemistry: "LFP",
  budget: null,
  ...over,
});

const battery = (over: Partial<FinderProduct & { id: string }> = {}) => ({
  id: "p",
  categorySlug: "ev-battery-packs",
  applications: ["E_SCOOTER"],
  price: 30_000,
  priceOnRequest: false,
  chemistry: "LFP",
  nominalVoltage: 51.2,
  energyWh: 2048,
  contDischargeA: 60,
  cycleLife: 2000,
  warrantyMonths: 36,
  ...over,
});

const item = (over: Partial<CompatProduct> & { id: string }): CompatProduct => ({
  name: over.id,
  categorySlug: "ev-battery-packs",
  chemistry: null,
  cellFormat: null,
  nominalVoltage: null,
  capacityAh: null,
  seriesCount: null,
  contDischargeA: null,
  bmsIncluded: null,
  chargerOutputV: null,
  chargerCurrentA: null,
  controllerMaxA: null,
  motorPowerW: null,
  ...over,
});

const pack = (over: Partial<CompatProduct> = {}) =>
  item({
    id: "pack",
    name: "48 V 30 Ah NMC",
    chemistry: "NMC",
    nominalVoltage: 46.8,
    capacityAh: 30,
    seriesCount: 13,
    contDischargeA: 40,
    bmsIncluded: true,
    ...over,
  });
const charger = (over: Partial<CompatProduct> = {}) =>
  item({
    id: "chg",
    categorySlug: "chargers",
    chemistry: "NMC",
    chargerOutputV: 54.6,
    chargerCurrentA: 5,
    ...over,
  });
const bms = (over: Partial<CompatProduct> = {}) =>
  item({
    id: "bms",
    name: "BMS 13S 40 A NMC",
    categorySlug: "bms-electronics",
    chemistry: "NMC",
    seriesCount: 13,
    contDischargeA: 40,
    ...over,
  });
const controller = (over: Partial<CompatProduct> = {}) =>
  item({
    id: "ctl",
    categorySlug: "ev-components",
    nominalVoltage: 48,
    controllerMaxA: 30,
    ...over,
  });
const cell = (over: Partial<CompatProduct> = {}) =>
  item({
    id: "cell",
    categorySlug: "li-ion-cells",
    chemistry: "NMC",
    cellFormat: "C18650",
    contDischargeA: 8,
    ...over,
  });
const part = (name: string) => item({ id: name, name, categorySlug: "accessories-diy" });

describe("voltage classes (§6.3)", () => {
  it.each([
    [12.8, 12],
    [25.6, 24],
    [36, 36],
    [46.8, 48],
    [51.2, 48],
    [64, 60],
    [76.8, 72],
    [22.2, null],
    [3.7, null],
  ])("%s V → class %s", (v, cls) => expect(voltageClass(v)).toBe(cls));

  it("matches by class, or within 7% outside the classes", () => {
    expect(sameVoltage(48, 51.2)).toBe(true);
    expect(sameVoltage(48, 36)).toBe(false);
    expect(sameVoltage(22.2, 22.2)).toBe(true);
    expect(sameVoltage(22.2, 25.6)).toBe(false);
  });
});

describe("finder requirement (§6.2)", () => {
  it("AC: e-scooter, 1000 W, 60 km, LFP → 48 V, 1,650 Wh, 26 A", () => {
    const need = finderRequirement(vehicle());
    expect(need.voltageV).toBe(48);
    expect(need.energyWh).toBe(1650);
    expect(Math.round(need.currentA)).toBe(26);
    expect(Math.round(need.capacityAh)).toBe(34);
  });

  it.each([
    [250, 36],
    [350, 36],
    [500, 48],
    [1000, 48],
    [1500, 60],
    [2000, 60],
    [3000, 72],
  ])("%s W motor → %s V", (w, v) => expect(vehicleVoltage("E_SCOOTER", w)).toBe(v));

  it("keeps e-rickshaws on 48 V whatever the motor", () => {
    expect(vehicleVoltage("E_RICKSHAW", 3000)).toBe(48);
  });

  it("uses the consumption of each vehicle plus a 10% buffer", () => {
    const wh = (use: "E_CYCLE" | "E_RICKSHAW" | "GOLF_CART") =>
      finderRequirement(vehicle({ use, rangeKm: 50 })).energyWh;
    expect(wh("E_CYCLE")).toBe(660);
    expect(wh("E_RICKSHAW")).toBe(3850);
    expect(wh("GOLF_CART")).toBe(4950);
  });

  it("sizes inverter and solar backup by load and depth of discharge", () => {
    expect([800, 801, 1600, 1601].map((w) => backupVoltage("INVERTER", w))).toEqual([
      12.8, 25.6, 25.6, 51.2,
    ]);
    expect(backupVoltage("SOLAR", 100)).toBe(51.2);
    const input: FinderInput = {
      kind: "backup",
      use: "INVERTER",
      loadW: 200,
      hours: 4,
      chemistry: "ANY",
      budget: null,
    };
    // 200 × 4 ÷ (0.9 × 0.9) × 1.1 = 1,086; NMC has a shallower 0.8 depth of discharge.
    expect(finderRequirement(input).energyWh).toBe(1086);
    expect(finderRequirement(input, "NMC").energyWh).toBe(1222);
    expect(finderRequirement({ ...input, chemistry: "NMC" }).energyWh).toBe(1222);
    expect(finderRequirement(input).currentA).toBeCloseTo(17.4, 1);
  });

  it("takes drone / robotics needs as entered, with no current requirement", () => {
    const need = finderRequirement({
      kind: "device",
      use: "DRONE",
      voltageV: 22.2,
      capacityAh: 16,
      chemistry: "NMC",
      budget: null,
    });
    expect(need).toEqual({ voltageV: 22.2, energyWh: 355, capacityAh: 16, currentA: 0 });
  });
});

describe("recommend()", () => {
  const ids = (input: FinderInput, products: ReturnType<typeof battery>[]) =>
    recommend(input, products).map((m) => m.product.id);

  it("drops products that miss any requirement", () => {
    const products = [
      battery({ id: "good" }),
      battery({ id: "small", energyWh: 1536 }),
      battery({ id: "weak", contDischargeA: 25 }),
      battery({ id: "volts", nominalVoltage: 36 }),
      battery({ id: "nmc", chemistry: "NMC" }),
      battery({ id: "app", applications: ["SOLAR"] }),
      battery({ id: "cell", categorySlug: "li-ion-cells" }),
      battery({ id: "nospec", chemistry: null }),
      battery({ id: "noenergy", energyWh: null }),
    ];
    expect(ids(vehicle(), products)).toEqual(["good"]);
  });

  it("ranks by closest energy, then price, and returns at most three", () => {
    const products = [
      battery({ id: "big", energyWh: 4000 }),
      battery({ id: "dear", price: 40_000 }),
      battery({ id: "cheap" }),
      battery({ id: "closest", energyWh: 1700, price: 90_000 }),
    ];
    expect(ids(vehicle(), products)).toEqual(["closest", "cheap", "dear"]);
  });

  it("keeps products up to 15% over budget, after those within it", () => {
    const products = [
      battery({ id: "slightly", price: 34_500, energyWh: 1700 }),
      battery({ id: "within", price: 29_000 }),
      battery({ id: "too-dear", price: 34_501 }),
      battery({ id: "quote", priceOnRequest: true, price: 0 }),
    ];
    const matches = recommend(vehicle({ budget: 30_000 }), products);
    expect(matches.map((m) => [m.product.id, m.overBudget])).toEqual([
      ["within", false],
      ["slightly", true],
    ]);
    expect(matches[1]!.reasons.at(-1)).toBe("Slightly over your ₹30,000 budget");
  });

  it("explains each match", () => {
    const [m] = recommend(vehicle(), [battery()]);
    expect(m!.reasons).toEqual([
      "51.2 V battery suits your 48 V system",
      "2,048 Wh — 24% more than you need",
      "About 74 km on a full charge",
      "Delivers 60 A continuously",
      "LFP cells rated for 2,000 charge cycles",
      "3-year warranty",
    ]);
    const [exact] = recommend(
      {
        kind: "backup",
        use: "INVERTER",
        loadW: 200,
        hours: 4,
        chemistry: "ANY",
        budget: null,
      },
      [
        battery({
          applications: ["INVERTER"],
          nominalVoltage: 12.8,
          energyWh: 1086,
          cycleLife: null,
          warrantyMonths: 18,
        }),
      ],
    );
    expect(exact!.reasons).toContain("1,086 Wh — meets your energy need");
    expect(exact!.reasons).toContain("About 4.4 hours of backup at your load");
    expect(exact!.reasons).toContain("18-month warranty");
  });

  it("treats LiPo as the light (NMC) option", () => {
    const input: FinderInput = {
      kind: "device",
      use: "DRONE",
      voltageV: 22.2,
      capacityAh: 16,
      chemistry: "NMC",
      budget: null,
    };
    const lipo = battery({
      applications: ["DRONE"],
      chemistry: "LIPO",
      nominalVoltage: 22.2,
      energyWh: 355,
    });
    const [m] = recommend(input, [lipo]);
    expect(m).toBeDefined();
    expect(m!.reasons.join()).not.toContain("continuously");
  });
});

describe("calculators", () => {
  it("adds up the appliance list and ignores unknown or negative entries", () => {
    expect(applianceLoadW({ fan: 2, light: 4, tv: 1, nope: 3, router: -1 })).toBe(290);
  });

  it("gives Wh, and Ah and current at 12.8 / 25.6 / 51.2 V", () => {
    const s = backupSizing(200, 4, "LFP");
    expect(s.energyWh).toBe(1086);
    expect(s.recommendedV).toBe(12.8);
    expect(s.options.map((o) => [o.voltageV, o.capacityAh])).toEqual([
      [12.8, 85],
      [25.6, 43],
      [51.2, 22],
    ]);
  });

  it("lists matching inverter batteries, the recommended voltage first", () => {
    const b = (id: string, nominalVoltage: number, over = {}) =>
      battery({
        id,
        applications: ["INVERTER"],
        nominalVoltage,
        energyWh: 1280,
        contDischargeA: 100,
        ...over,
      });
    const found = backupProducts(200, 4, "LFP", [
      b("v24", 25.6, { energyWh: 1200 }),
      b("v12-big", 12.8, { energyWh: 2560 }),
      b("v12", 12.8),
      b("nmc", 12.8, { chemistry: "NMC" }),
      b("scooter", 12.8, { applications: ["E_SCOOTER"] }),
      b("small", 12.8, { energyWh: 500 }),
    ]);
    expect(found.map((p) => p.id)).toEqual(["v12", "v12-big", "v24"]);
  });

  it("estimates range as usable Wh ÷ consumption, ±15%", () => {
    // 48 × 30 × 0.9 ÷ 25 = 51.8 km
    expect(estimateRangeKm("E_SCOOTER", 48, 30, "LFP")).toEqual({ min: 44, typical: 52, max: 60 });
    expect(estimateRangeKm("E_SCOOTER", 48, 30, "NMC").typical).toBe(46);
  });
});

describe("compatibility (§6.4)", () => {
  it("classifies products", () => {
    expect(
      [
        pack(),
        charger(),
        bms(),
        controller(),
        item({ id: "m", motorPowerW: 1000 }),
        cell(),
        part("18650 Cell Holder 2P"),
        part("Pure Nickel Strip 0.15 × 8 mm"),
        part("Silicone Wire"),
        bms({ name: "Active Balancer 2 A 16S" }),
        item({ id: "x", categorySlug: "chargers" }),
        item({ id: "y" }),
      ].map(productKind),
    ).toEqual([
      "pack",
      "charger",
      "bms",
      "controller",
      "motor",
      "cell",
      "holder",
      "strip",
      "other",
      "other",
      "other",
      "other",
    ]);
  });

  it("AC: 13S NMC pack takes the 54.6 V charger, not the 58.4 V LFP one", () => {
    expect(packMaxV(pack())).toBe(54.6);
    expect(isCompatible(pack(), charger())!.status).toBe("ok");
    const lfp = charger({ chemistry: "LFP", chargerOutputV: 58.4, chargerCurrentA: 10 });
    expect(isCompatible(pack(), lfp)).toEqual({ status: "no", reason: "Chemistry mismatch" });
    // Order does not matter.
    expect(isCompatible(lfp, pack())).toEqual(isCompatible(pack(), lfp));
  });

  it("checks charger voltage (±1%) and current (0.1–0.5 × Ah)", () => {
    const at = (over: Partial<CompatProduct>) => isCompatible(pack(), charger(over))!;
    expect(at({ chargerOutputV: 55.1 }).status).toBe("ok");
    expect(at({ chargerOutputV: 58.8 }).reason).toContain("Voltage mismatch");
    expect(at({ chargerCurrentA: 15 }).status).toBe("ok");
    expect(at({ chargerCurrentA: 16 }).reason).toContain("too high");
    expect(at({ chargerCurrentA: 2 })).toMatchObject({ status: "warn" });
    expect(at({ chargerCurrentA: 2 }).reason).toContain("Slow charge");
    expect(at({ chargerCurrentA: null }).status).toBe("warn");
  });

  it("checks BMS chemistry, cell count and rating", () => {
    expect(isCompatible(pack(), bms())!.status).toBe("ok");
    expect(isCompatible(pack(), bms({ chemistry: "LFP" }))!.reason).toBe("Chemistry mismatch");
    expect(isCompatible(pack(), bms({ seriesCount: 10 }))!.reason).toContain("Cell count");
    expect(isCompatible(pack(), bms({ contDischargeA: 30 }))!.reason).toContain("below");
    expect(
      isCompatible(pack({ contDischargeA: null }), bms({ contDischargeA: null }))!.status,
    ).toBe("ok");
  });

  it("checks controller and motor voltage and current", () => {
    expect(isCompatible(pack(), controller())!.status).toBe("ok");
    expect(isCompatible(pack(), controller({ nominalVoltage: 72 }))!.status).toBe("no");
    expect(isCompatible(pack(), controller({ nominalVoltage: null }))!.status).toBe("no");
    expect(isCompatible(pack({ nominalVoltage: 22.2 }), controller())!.status).toBe("no");
    expect(isCompatible(pack(), controller({ controllerMaxA: 50 }))!.reason).toContain("Draws");
    const motor = item({ id: "m", nominalVoltage: 48, motorPowerW: 1000 });
    expect(isCompatible(pack(), motor)!.status).toBe("ok"); // 26 A
    expect(isCompatible(pack({ contDischargeA: null }), motor)!.status).toBe("no");
  });

  it("checks cells against holders and nickel strip", () => {
    const holder = part("18650 Cell Holder 2P");
    const strip = part("Pure Nickel Strip 0.15 × 8 mm");
    expect(isCompatible(cell(), holder)!.status).toBe("ok");
    expect(isCompatible(cell({ cellFormat: "C21700" }), holder)!.status).toBe("no");
    expect(isCompatible(cell({ cellFormat: null }), holder)!.status).toBe("no");
    expect(isCompatible(cell(), strip)!.status).toBe("ok");
    expect(isCompatible(cell({ contDischargeA: 15 }), strip)).toMatchObject({ status: "warn" });
    expect(isCompatible(cell({ contDischargeA: null }), strip)!.status).toBe("ok");
    expect(isCompatible(cell({ cellFormat: "PRISMATIC" }), strip)!.status).toBe("no");
  });

  it("returns null for unrelated products", () => {
    expect(isCompatible(pack(), pack({ id: "other" }))).toBeNull();
    expect(isCompatible(charger(), bms())).toBeNull();
  });

  it("lets a manual override force or block a pair, in either order", () => {
    const block = { productAId: "chg", productBId: "pack", compatible: false, reason: "Plug" };
    expect(isCompatible(pack(), charger(), [block])).toEqual({ status: "no", reason: "Plug" });
    const force = { productAId: "pack", productBId: "w", compatible: true, reason: "Fits" };
    expect(isCompatible(part("w"), pack(), [force])).toEqual({ status: "ok", reason: "Fits" });
  });

  it("lists pairings and suggests one in-stock item of each kind", () => {
    const sell = (p: CompatProduct, price: number, stock = 5) => ({ ...p, price, stock });
    const target = sell(pack(), 20_000);
    const all = [
      target,
      sell(charger({ id: "c-dear" }), 3000),
      sell(charger({ id: "c-cheap" }), 2000),
      sell(charger({ id: "c-gone" }), 1000, 0),
      sell(charger({ id: "c-slow", chargerCurrentA: 2 }), 500),
      sell(controller(), 2999),
      sell(bms(), 1499),
      sell(part("wire"), 100),
    ];
    expect(pairings(target, all).map((x) => x.product.id)).not.toContain("wire");
    expect(boughtTogether(target, all).map((p) => p.id)).toEqual(["c-cheap", "ctl"]);
    expect(boughtTogether({ ...target, bmsIncluded: false }, all).map((p) => p.id)).toEqual([
      "bms",
      "c-cheap",
      "ctl",
    ]);
    expect(boughtTogether(target, all, [], 1)).toHaveLength(1);
  });

  it("warns only about chargers that fit no battery in the cart", () => {
    const lfp = charger({ id: "lfp", chemistry: "LFP", chargerOutputV: 58.4 });
    expect(cartMismatches([pack(), lfp, charger()])).toEqual([
      {
        productId: "lfp",
        name: "lfp",
        reason: "Does not match 48 V 30 Ah NMC. Chemistry mismatch.",
      },
    ]);
    expect(cartMismatches([lfp])).toEqual([]);
    const lfpPack = pack({ id: "lfp-pack", chemistry: "LFP", seriesCount: 16 });
    expect(cartMismatches([pack(), lfpPack, lfp])).toEqual([]);
  });
});
