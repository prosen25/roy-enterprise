import "dotenv/config";
import { describe, expect, it } from "vitest";
import {
  boughtTogether,
  finderRequirement,
  isCompatible,
  MOTOR_WATTS,
  pairings,
  recommend,
  VEHICLES,
  voltageClass,
  type FinderInput,
} from "@/lib/battery-math";
import { loadCatalog } from "@/server/catalog/queries";
import { getCompatRules } from "@/server/catalog/compat";

// Needs a migrated and seeded database: `pnpm db:migrate && pnpm db:seed`.
const bySku = async (sku: string) => (await loadCatalog()).find((p) => p.sku === sku)!;

/** Every recommendation must cover voltage class, energy and current on its own chemistry. */
async function check(input: FinderInput) {
  const matches = recommend(input, await loadCatalog());
  for (const { product } of matches) {
    const need = finderRequirement(input, product.chemistry!);
    if (voltageClass(need.voltageV) !== null)
      expect(voltageClass(product.nominalVoltage!)).toBe(voltageClass(need.voltageV));
    expect(product.energyWh).toBeGreaterThanOrEqual(need.energyWh);
    expect(product.contDischargeA).toBeGreaterThanOrEqual(need.currentA);
    expect(product.applications).toContain(input.use);
  }
  return matches.map((m) => m.product.sku);
}

describe("recommend() against the seeded catalogue", () => {
  it("AC: e-scooter 1000 W / 60 km / LFP", async () => {
    const skus = await check({
      kind: "vehicle",
      use: "E_SCOOTER",
      motorW: 1000,
      rangeKm: 60,
      chemistry: "LFP",
      budget: null,
    });
    expect(skus).toEqual(["RE-EVP-006"]);
  });

  it("finds an inverter battery for a fan, lights, TV and router", async () => {
    const skus = await check({
      kind: "backup",
      use: "INVERTER",
      loadW: 210,
      hours: 4,
      chemistry: "ANY",
      budget: null,
    });
    expect(skus[0]).toBe("RE-ESS-001");
  });

  it("finds the drone pack", async () => {
    const skus = await check({
      kind: "device",
      use: "DRONE",
      voltageV: 22.2,
      capacityAh: 16,
      chemistry: "NMC",
      budget: null,
    });
    expect(skus).toEqual(["RE-SPL-001"]);
  });

  it("holds for every vehicle, motor size and range", async () => {
    let found = 0;
    for (const use of VEHICLES)
      for (const motorW of MOTOR_WATTS)
        for (const rangeKm of [10, 40, 80, 150])
          found += (
            await check({
              kind: "vehicle",
              use,
              motorW,
              rangeKm,
              chemistry: "ANY",
              budget: null,
            })
          ).length;
    expect(found).toBeGreaterThan(20);
  });
});

describe("compatibility on the seeded catalogue", () => {
  it("AC: 48 V NMC pack takes the 54.6 V 5 A charger, not the 58.4 V LFP one", async () => {
    const pack = await bySku("RE-EVP-004");
    expect(isCompatible(pack, await bySku("RE-CHG-002"))!.status).toBe("ok");
    expect(isCompatible(pack, await bySku("RE-CHG-003"))).toEqual({
      status: "no",
      reason: "Chemistry mismatch",
    });
  });

  it("applies the seeded overrides", async () => {
    const rules = await getCompatRules();
    expect(rules.length).toBeGreaterThanOrEqual(3);
    const telecom = await bySku("RE-SPL-004");
    const lfpCharger = await bySku("RE-CHG-003");
    expect(isCompatible(telecom, lfpCharger)!.status).toBe("ok");
    expect(isCompatible(telecom, lfpCharger, rules)!.status).toBe("no");
    expect(isCompatible(await bySku("RE-EVC-001"), await bySku("RE-EVC-004"), rules)!.status).toBe(
      "ok",
    );
  });

  it("suggests add-ons for a scooter pack and lists packs for a charger", async () => {
    const [catalog, rules] = await Promise.all([loadCatalog(), getCompatRules()]);
    const pack = await bySku("RE-EVP-004");
    expect(boughtTogether(pack, catalog, rules).map((p) => p.sku)).toContain("RE-CHG-002");
    const fits = pairings(await bySku("RE-CHG-002"), catalog, rules)
      .filter((x) => x.result.status !== "no")
      .map((x) => x.product.sku);
    expect(fits).toContain("RE-EVP-004");
  });
});
