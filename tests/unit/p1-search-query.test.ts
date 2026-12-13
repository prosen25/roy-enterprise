import { describe, expect, it } from "vitest";
import { parseSearchQuery, removeFromQuery, voltageClass } from "@/lib/catalog/search-query";

describe("parseSearchQuery (FR-SRCH-02/03)", () => {
  it("turns `48v 30ah lfp` into filters with nothing left over", () => {
    const r = parseSearchQuery("48v 30ah lfp");
    expect(r.filters.voltage).toEqual([48, 51.2]);
    expect(r.filters.capacityMin).toBe(30);
    expect(r.filters.chemistry).toEqual(["LFP"]);
    expect(r.text).toEqual([]);
    expect(r.chips.map((c) => c.label)).toEqual(["48 V", "≥ 30 Ah", "LFP"]);
  });

  it("is case-insensitive and keeps unrecognised words as text", () => {
    const r = parseSearchQuery("48V Scooter LiFePO4");
    expect(r.filters.chemistry).toEqual(["LFP"]); // lifepo4 = lfp
    expect(r.text).toEqual(["Scooter"]);
  });

  it("parses energy, cell format, BMS and smart tokens", () => {
    const r = parseSearchQuery("2kwh 21700 bms smart");
    expect(r.filters.energyMin).toBe(2000);
    expect(r.filters.cellFormat).toEqual(["C21700"]);
    expect(r.filters.bms).toBe(true);
    expect(r.filters.smartBms).toBe(true);
  });

  it("applies synonyms for applications", () => {
    expect(parseSearchQuery("ebike battery").filters.application).toEqual(["E_CYCLE", "E_SCOOTER"]);
    expect(parseSearchQuery("e-bike").filters.application).toEqual(["E_CYCLE", "E_SCOOTER"]);
    expect(parseSearchQuery("e bike").filters.application).toEqual(["E_CYCLE", "E_SCOOTER"]);
    expect(parseSearchQuery("erickshaw").filters.application).toEqual(["E_RICKSHAW"]);
    expect(parseSearchQuery("rickshaw 105ah").filters.application).toEqual(["E_RICKSHAW"]);
    const inv = parseSearchQuery("inverter battery 100ah");
    expect(inv.filters.application).toEqual(["INVERTER"]);
    expect(inv.text).toEqual([]); // the phrase is consumed whole
  });

  it("leaves typos and plain words for trigram matching", () => {
    const r = parseSearchQuery("lithum charger");
    expect(r.text).toEqual(["lithum", "charger"]);
    expect(r.chips).toEqual([]);
  });

  it("maps voltage to its system class and passes other voltages through", () => {
    expect(voltageClass(12)).toEqual([12, 12.8]);
    expect(voltageClass(72)).toEqual([72, 76.8]);
    expect(voltageClass(3.7)).toEqual([3.7]);
  });

  it("removes a chip token from the query for the × link", () => {
    expect(removeFromQuery("48v 30ah lfp", "30ah")).toBe("48v lfp");
    expect(removeFromQuery("ebike 48v", "ebike")).toBe("48v");
  });

  it("handles empty input", () => {
    const r = parseSearchQuery("   ");
    expect(r.text).toEqual([]);
    expect(r.chips).toEqual([]);
  });
});
