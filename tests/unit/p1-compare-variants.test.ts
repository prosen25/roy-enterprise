import { describe, expect, it } from "vitest";
import { buildCompareRows } from "@/lib/catalog/compare";
import { differingAttrs, sortVariants, variantLabel } from "@/lib/catalog/variants";
import { specChips } from "@/lib/catalog/spec-chips";
import { mk } from "./p1-fixtures";

describe("buildCompareRows (FR-CAT-06)", () => {
  const a = mk({ nominalVoltage: 51.2, capacityAh: 30, chemistry: "LFP", connector: "XT90" });
  const b = mk({
    nominalVoltage: 51.2,
    capacityAh: 40,
    chemistry: "LFP",
    connector: "Anderson SB175",
  });
  const rows = buildCompareRows([a, b]);
  const row = (label: string) => rows.find((r) => r.label === label);

  it("flags rows where values differ", () => {
    expect(row("Capacity")).toMatchObject({ values: ["30 Ah", "40 Ah"], differs: true });
    expect(row("Connector")?.differs).toBe(true);
    expect(row("Nominal voltage")).toMatchObject({ values: ["51.2 V", "51.2 V"], differs: false });
    expect(row("Chemistry")?.differs).toBe(false);
  });
  it("hides rows that are empty for every product", () => {
    expect(row("Motor power")).toBeUndefined();
    expect(row("Charger output")).toBeUndefined();
    expect(row("Weight")).toBeUndefined();
  });
  it("shows a row when at least one product has a value", () => {
    const r = buildCompareRows([a, mk({ weightKg: 12 })]).find((x) => x.label === "Weight");
    expect(r?.values).toEqual(["", "12 kg"]);
    expect(r?.differs).toBe(true);
  });
});

describe("variants", () => {
  const v30 = mk({ nominalVoltage: 51.2, capacityAh: 30, connector: "XT90", chemistry: "LFP" });
  const v40 = mk({ nominalVoltage: 51.2, capacityAh: 40, connector: "XT90", chemistry: "LFP" });
  const v30a = mk({
    nominalVoltage: 51.2,
    capacityAh: 30,
    connector: "Anderson SB175",
    chemistry: "LFP",
  });
  it("lists only the attributes that differ", () => {
    expect(differingAttrs([v30, v40])).toEqual(["capacity"]);
    expect(differingAttrs([v30, v40, v30a])).toEqual(["capacity", "connector"]);
    expect(differingAttrs([v30])).toEqual([]);
  });
  it("labels and orders variants", () => {
    const attrs = differingAttrs([v30, v40, v30a]);
    expect(sortVariants([v40, v30a, v30]).map((v) => variantLabel(v, attrs))).toEqual([
      "30 Ah · Anderson SB175",
      "30 Ah · XT90",
      "40 Ah · XT90",
    ]);
  });
});

describe("specChips (FR-CAT-04)", () => {
  it("shows voltage · capacity · chemistry for packs", () => {
    const chips = specChips(mk({ nominalVoltage: 48, capacityAh: 30, chemistry: "LFP" }));
    expect(chips.map((c) => c.value)).toEqual(["48 V", "30 Ah", "LFP"]);
  });
  it("is category specific for chargers and never exceeds the maximum", () => {
    const chips = specChips(
      mk({
        categorySlug: "chargers",
        chargerOutputV: 58.4,
        chargerCurrentA: 10,
        chemistry: "LFP",
        cycleLife: 500,
      }),
      3,
    );
    expect(chips.map((c) => c.value)).toEqual(["58.4 V", "10 A", "LFP"]);
    expect(
      specChips(mk({ nominalVoltage: 12, capacityAh: 1, chemistry: "NMC", cycleLife: 500 }), 3),
    ).toHaveLength(3);
  });
});
