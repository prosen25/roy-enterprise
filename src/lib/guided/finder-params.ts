/** The Finder's answers live in the URL, so results can be shared, reloaded and returned to. */
import { APPLIANCES, applianceLoadW, VEHICLES, type FinderInput } from "@/lib/battery-math";

export const FINDER_USES = [
  { value: "E_CYCLE", label: "E-cycle" },
  { value: "E_SCOOTER", label: "E-scooter / e-bike" },
  { value: "E_RICKSHAW", label: "E-rickshaw" },
  { value: "GOLF_CART", label: "Golf cart" },
  { value: "INVERTER", label: "Home inverter" },
  { value: "SOLAR", label: "Solar storage" },
  { value: "DRONE", label: "Drone" },
  { value: "ROBOTICS", label: "Robotics" },
  { value: "PORTABLE", label: "Portable / camping" },
  { value: "OTHER", label: "Something else" },
] as const;
export type FinderUse = (typeof FINDER_USES)[number]["value"];

export const LIMITS = {
  motorW: [100, 10_000],
  rangeKm: [10, 150],
  loadW: [1, 10_000],
  hours: [1, 12],
  voltageV: [3, 100],
  series: [1, 30],
  capacityAh: [1, 500],
  budget: [1_000, 10_000_000],
} as const;

export type Answers = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** A number inside the limits, or null. */
export function numberIn(raw: string | string[] | undefined, key: keyof typeof LIMITS) {
  const text = one(raw)?.trim();
  if (!text) return null;
  const n = Number(text);
  const [min, max] = LIMITS[key];
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

/** `fan:2,light:4` → `{ fan: 2, light: 4 }`. */
export function parseAppliances(raw: string | string[] | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  for (const part of one(raw)?.split(",") ?? []) {
    const [id, qty] = part.split(":");
    const n = Number(qty);
    if (APPLIANCES.some((a) => a.id === id) && Number.isInteger(n) && n > 0 && n <= 20)
      out[id!] = n;
  }
  return out;
}

export const formatAppliances = (q: Record<string, number>) =>
  Object.entries(q)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `${id}:${n}`)
    .join(",");

/**
 * Null when the answers are missing or out of range (the wizard is shown instead). "Something else"
 * has no requirement and is handled by the page.
 */
export function parseFinderParams(params: Answers): FinderInput | null {
  const use = one(params.use);
  const chem = one(params.chem);
  const chemistry = chem === "LFP" || chem === "NMC" ? chem : "ANY";
  const budget = numberIn(params.budget, "budget");
  const common = { chemistry, budget } as const;

  const vehicle = VEHICLES.find((v) => v === use);
  if (vehicle) {
    const motorW = numberIn(params.w, "motorW");
    const rangeKm = numberIn(params.km, "rangeKm");
    return motorW && rangeKm ? { ...common, kind: "vehicle", use: vehicle, motorW, rangeKm } : null;
  }
  if (use === "INVERTER" || use === "SOLAR") {
    // A custom wattage wins over the checklist.
    const loadW =
      numberIn(params.load, "loadW") ?? (applianceLoadW(parseAppliances(params.a)) || null);
    const hours = numberIn(params.h, "hours");
    return loadW && hours ? { ...common, kind: "backup", use, loadW, hours } : null;
  }
  if (use === "DRONE" || use === "ROBOTICS" || use === "PORTABLE") {
    const series = numberIn(params.s, "series");
    const voltageV = series
      ? Math.round(series * (chemistry === "LFP" ? 3.2 : 3.7) * 10) / 10
      : numberIn(params.v, "voltageV");
    const capacityAh = numberIn(params.ah, "capacityAh");
    return voltageV && capacityAh ? { ...common, kind: "device", use, voltageV, capacityAh } : null;
  }
  return null;
}
