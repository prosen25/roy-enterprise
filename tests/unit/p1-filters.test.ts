import { describe, expect, it } from "vitest";
import {
  applyFilters,
  buildFacets,
  emptyFilters,
  filtersToParams,
  mergeFilters,
  parseFilters,
  sortProducts,
} from "@/lib/catalog/filters";
import { mk } from "./p1-fixtures";

const catalog = [
  mk({
    name: "A 48V 30Ah LFP",
    chemistry: "LFP",
    nominalVoltage: 51.2,
    capacityAh: 30,
    price: 28000,
    applications: ["E_SCOOTER"],
    connector: "XT90",
    ratingAvg: 4.5,
    ratingCount: 10,
    createdAt: 3,
  }),
  mk({
    name: "B 48V 40Ah LFP",
    chemistry: "LFP",
    nominalVoltage: 51.2,
    capacityAh: 40,
    price: 36000,
    applications: ["E_SCOOTER"],
    connector: "XT90",
    ratingAvg: 4.8,
    ratingCount: 5,
    createdAt: 2,
    stock: 0,
  }),
  mk({
    name: "C 48V 24Ah NMC",
    chemistry: "NMC",
    nominalVoltage: 48,
    capacityAh: 24,
    price: 22000,
    applications: ["E_SCOOTER"],
    connector: "XT90",
    ratingAvg: 4.1,
    ratingCount: 20,
    createdAt: 1,
  }),
  mk({
    name: "D 12V 100Ah LFP",
    chemistry: "LFP",
    nominalVoltage: 12.8,
    capacityAh: 100,
    price: 25000,
    applications: ["INVERTER", "SOLAR"],
    createdAt: 4,
    bmsIncluded: true,
    bmsType: "SMART_BT",
  }),
  mk({
    name: "E Charger",
    categorySlug: "chargers",
    categoryName: "Chargers",
    chemistry: "LFP",
    price: 5000,
    applications: ["E_SCOOTER"],
    createdAt: 5,
  }),
  mk({
    name: "F Cabinet",
    priceOnRequest: true,
    price: 0,
    mrp: 0,
    capacityAh: 100,
    nominalVoltage: 307.2,
    chemistry: "LFP",
    createdAt: 6,
  }),
];
const names = (ps: { name: string }[]) => ps.map((p) => p.name[0]);

describe("parseFilters / filtersToParams", () => {
  it("round-trips through the URL", () => {
    const f = parseFilters({
      chemistry: ["lfp", "NMC"],
      voltage: "48,51.2",
      capMin: "30",
      priceMax: "30000",
      inStock: "1",
      bms: "true",
    });
    expect(f.chemistry).toEqual(["LFP", "NMC"]);
    expect(f.voltage).toEqual([48, 51.2]);
    expect(f.capacityMin).toBe(30);
    expect(f.inStock).toBe(true);
    const again = parseFilters(Object.fromEntries(filtersToParams(f).entries()));
    expect(again.capacityMin).toBe(30);
    expect(again.priceMax).toBe(30000);
    expect(again.bms).toBe(true);
  });

  it("ignores junk values", () => {
    const f = parseFilters({ capMin: "abc", voltage: "x,-1", priceMin: "" });
    expect(f.capacityMin).toBeUndefined();
    expect(f.voltage).toEqual([]);
    expect(f.priceMin).toBeUndefined();
  });
});

describe("applyFilters", () => {
  it("combines facets with AND across facets and OR within one", () => {
    const f = { ...emptyFilters(), chemistry: ["LFP"], voltage: [48, 51.2], capacityMin: 30 };
    expect(names(applyFilters(catalog, f))).toEqual(["A", "B"]);
    const both = { ...emptyFilters(), chemistry: ["LFP", "NMC"], voltage: [48, 51.2] };
    expect(names(applyFilters(catalog, both))).toEqual(["A", "B", "C"]);
  });

  it("supports ranges, in-stock and BMS toggles", () => {
    expect(
      names(applyFilters(catalog, { ...emptyFilters(), priceMin: 24000, priceMax: 30000 })),
    ).toEqual(["A", "D"]);
    expect(
      names(
        applyFilters(catalog, {
          ...emptyFilters(),
          inStock: true,
          chemistry: ["LFP"],
          voltage: [51.2],
        }),
      ),
    ).toEqual(["A"]);
    expect(names(applyFilters(catalog, { ...emptyFilters(), smartBms: true }))).toEqual(["D"]);
  });

  it("excludes price-on-request products from price filters only", () => {
    expect(names(applyFilters(catalog, { ...emptyFilters(), priceMax: 1_000_000 }))).not.toContain(
      "F",
    );
    expect(names(applyFilters(catalog, emptyFilters()))).toContain("F");
  });

  it("filters by application and category", () => {
    expect(names(applyFilters(catalog, { ...emptyFilters(), application: ["INVERTER"] }))).toEqual([
      "D",
    ]);
    expect(names(applyFilters(catalog, { ...emptyFilters(), category: ["chargers"] }))).toEqual([
      "E",
    ]);
  });
});

describe("buildFacets (counts)", () => {
  it("counts each option against all the other filters, not its own", () => {
    const f = { ...emptyFilters(), chemistry: ["LFP"] };
    const facets = buildFacets(catalog, f);
    // Chemistry counts ignore the chemistry filter itself, so NMC stays visible with its count.
    const chem = Object.fromEntries(facets.chemistry.map((o) => [o.value, o.count]));
    expect(chem).toEqual({ LFP: 5, NMC: 1 });
    expect(facets.chemistry.find((o) => o.value === "LFP")?.selected).toBe(true);
    // Voltage counts honour the chemistry filter.
    const volt = Object.fromEntries(facets.voltage.map((o) => [o.value, o.count]));
    expect(volt["48"]).toBeUndefined(); // only the NMC pack is 48 V
    expect(volt["51.2"]).toBe(2);
  });

  it("returns ranges only when products differ, and skips price-on-request", () => {
    const facets = buildFacets(catalog, emptyFilters());
    expect(facets.capacity).toEqual({ min: 24, max: 100 });
    expect(facets.price).toEqual({ min: 5000, max: 36000 });
    expect(buildFacets([catalog[0]!], emptyFilters()).capacity).toBeNull();
  });

  it("counts toggles", () => {
    const facets = buildFacets(catalog, emptyFilters());
    expect(facets.inStock).toBe(5);
    expect(facets.smartBms).toBe(1);
    expect(facets.bms).toBe(1);
  });

  it("keeps a selected option visible even when other filters zero its count", () => {
    const f = { ...emptyFilters(), chemistry: ["NMC"], voltage: [12.8] };
    expect(buildFacets(catalog, f).chemistry.find((o) => o.value === "NMC")).toMatchObject({
      count: 0,
      selected: true,
    });
  });
});

describe("mergeFilters", () => {
  it("unions lists and tightens ranges", () => {
    const m = mergeFilters(
      { ...emptyFilters(), chemistry: ["LFP"], capacityMin: 20 },
      { chemistry: ["NMC", "LFP"], capacityMin: 30 },
    );
    expect(m.chemistry).toEqual(["LFP", "NMC"]);
    expect(m.capacityMin).toBe(30);
  });
});

describe("sortProducts", () => {
  it("sorts by price both ways with price-on-request last", () => {
    expect(names(sortProducts(catalog, "price-asc"))).toEqual(["E", "C", "D", "A", "B", "F"]);
    expect(names(sortProducts(catalog, "price-desc"))).toEqual(["B", "A", "D", "C", "E", "F"]);
  });
  it("sorts by capacity, newest and rating", () => {
    expect(names(sortProducts(catalog, "capacity-desc")).slice(0, 3)).toEqual(["D", "F", "B"]);
    expect(names(sortProducts(catalog, "newest")).slice(0, 2)).toEqual(["F", "E"]);
    expect(names(sortProducts(catalog, "rating")).slice(0, 2)).toEqual(["B", "A"]);
  });
  it("ranks by text-match score for relevance", () => {
    const scores = new Map([
      [catalog[2]!.id, 3],
      [catalog[0]!.id, 1],
    ]);
    expect(names(sortProducts(catalog, "relevance", scores)).slice(0, 2)).toEqual(["C", "A"]);
  });
});
