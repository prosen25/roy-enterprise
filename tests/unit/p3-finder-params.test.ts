import { describe, expect, it } from "vitest";
import {
  formatAppliances,
  numberIn,
  parseAppliances,
  parseFinderParams,
} from "@/lib/guided/finder-params";

describe("finder URL parameters", () => {
  it("reads the vehicle path", () => {
    expect(
      parseFinderParams({ use: "E_SCOOTER", w: "1000", km: "60", chem: "LFP", budget: "40000" }),
    ).toEqual({
      kind: "vehicle",
      use: "E_SCOOTER",
      motorW: 1000,
      rangeKm: 60,
      chemistry: "LFP",
      budget: 40000,
    });
  });

  it("reads the inverter path from the checklist, or a custom wattage", () => {
    const base = { use: "INVERTER", a: "fan:1,light:2,tv:1,router:1", h: "4" };
    expect(parseFinderParams(base)).toMatchObject({ kind: "backup", loadW: 210, hours: 4 });
    expect(parseFinderParams({ ...base, load: "900" })).toMatchObject({ loadW: 900 });
  });

  it("turns a cell count into volts using the chosen chemistry", () => {
    const base = { use: "DRONE", s: "6", ah: "16" };
    expect(parseFinderParams(base)).toMatchObject({ voltageV: 22.2, chemistry: "ANY" });
    expect(parseFinderParams({ ...base, chem: "LFP" })).toMatchObject({ voltageV: 19.2 });
    expect(parseFinderParams({ use: "PORTABLE", v: "25.6", ah: "40" })).toMatchObject({
      voltageV: 25.6,
    });
  });

  it("rejects missing, unknown or out-of-range answers", () => {
    for (const bad of [
      {},
      { use: "OTHER" },
      { use: "ROCKET" },
      { use: "E_SCOOTER", w: "1000" },
      { use: "E_SCOOTER", w: "1000", km: "9000" },
      { use: "SOLAR", h: "4" },
      { use: "SOLAR", load: "500", h: "13" },
      { use: "ROBOTICS", v: "abc", ah: "10" },
    ])
      expect(parseFinderParams(bad)).toBeNull();
  });

  it("parses numbers and appliance lists defensively", () => {
    expect(numberIn(["5", "9"], "hours")).toBe(5);
    expect(numberIn("  ", "hours")).toBeNull();
    expect(parseAppliances("fan:2,bogus:1,tv:99,light:-1,router:1.5")).toEqual({ fan: 2 });
    expect(parseAppliances(undefined)).toEqual({});
    expect(formatAppliances({ fan: 2, tv: 0, light: 3 })).toBe("fan:2,light:3");
  });
});
