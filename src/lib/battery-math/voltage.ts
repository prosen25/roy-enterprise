/** System-voltage classes and cell chemistry constants (SPEC §6.3). Shared with the Pack Builder (P4). */

export const SYSTEM_VOLTAGES = [12, 24, 36, 48, 60, 72] as const;
export type SystemVoltage = (typeof SYSTEM_VOLTAGES)[number];

const TOLERANCE = 0.07;
// Guards the boundary against floating-point noise (e.g. 1.07 − 1).
const EPSILON = 1e-9;

const within = (actual: number, target: number) =>
  Math.abs(actual - target) / target <= TOLERANCE + EPSILON;

/** 51.2 V LFP → 48, 25.6 V → 24, 46.8 V → 48; null when outside every class (e.g. 22.2 V). */
export function voltageClass(volts: number): SystemVoltage | null {
  return SYSTEM_VOLTAGES.find((c) => within(volts, c)) ?? null;
}

/** Same class when the requirement has one; otherwise within ±7% of the requirement. */
export function sameVoltage(required: number, actual: number): boolean {
  const cls = voltageClass(required);
  return cls !== null ? voltageClass(actual) === cls : within(actual, required);
}

/** Full-charge volts per series cell. */
export const CELL_MAX_V: Record<string, number> = {
  NMC: 4.2,
  LIPO: 4.2,
  LCO: 4.2,
  LFP: 3.65,
  LTO: 2.8,
};

/** Usable depth of discharge. */
export const depthOfDischarge = (chemistry: string) => (chemistry === "LFP" ? 0.9 : 0.8);
