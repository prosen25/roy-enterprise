/** Finder and calculator formulas (SPEC §6.2). */
import { depthOfDischarge } from "./voltage";

export const INVERTER_EFFICIENCY = 0.9;
export const BUFFER = 1.1;

export const VEHICLES = ["E_CYCLE", "E_SCOOTER", "E_RICKSHAW", "GOLF_CART"] as const;
export type Vehicle = (typeof VEHICLES)[number];
export type BackupUse = "INVERTER" | "SOLAR";
export type DeviceUse = "DRONE" | "ROBOTICS" | "PORTABLE";

/** Wh per km. */
export const CONSUMPTION: Record<Vehicle, number> = {
  E_CYCLE: 12,
  E_SCOOTER: 25,
  E_RICKSHAW: 70,
  GOLF_CART: 90,
};

export const MOTOR_WATTS = [250, 350, 500, 750, 1000, 1500, 2000, 3000] as const;

export type Appliance = { id: string; label: string; watts: number };
export const APPLIANCES: readonly Appliance[] = [
  { id: "fan", label: "Ceiling fan", watts: 75 },
  { id: "light", label: "LED light", watts: 10 },
  { id: "tv", label: "TV", watts: 100 },
  { id: "fridge", label: "Fridge", watts: 200 },
  { id: "router", label: "Wi-Fi router", watts: 15 },
  { id: "laptop", label: "Laptop", watts: 65 },
];

/** Total watts of `{ applianceId: quantity }`; unknown ids are ignored. */
export function applianceLoadW(quantities: Record<string, number>): number {
  return APPLIANCES.reduce((sum, a) => sum + a.watts * Math.max(0, quantities[a.id] ?? 0), 0);
}

export function vehicleVoltage(vehicle: Vehicle, motorW: number): number {
  if (vehicle === "E_RICKSHAW") return 48;
  if (motorW <= 350) return 36;
  if (motorW <= 1000) return 48;
  if (motorW <= 2000) return 60;
  return 72;
}

export function backupVoltage(use: BackupUse, loadW: number): number {
  if (use === "SOLAR") return 51.2;
  if (loadW <= 800) return 12.8;
  return loadW <= 1600 ? 25.6 : 51.2;
}

export const vehicleEnergyWh = (vehicle: Vehicle, rangeKm: number) =>
  rangeKm * CONSUMPTION[vehicle] * BUFFER;

export const backupEnergyWh = (loadW: number, hours: number, chemistry: string) =>
  ((loadW * hours) / (depthOfDischarge(chemistry) * INVERTER_EFFICIENCY)) * BUFFER;

export const vehicleCurrentA = (motorW: number, volts: number) => (motorW / volts) * 1.25;

export const backupCurrentA = (loadW: number, volts: number) => loadW / (volts * 0.9);

/** Estimated range on one charge, ±15% around the usable energy ÷ consumption. */
export function estimateRangeKm(
  vehicle: Vehicle,
  volts: number,
  capacityAh: number,
  chemistry: string,
): { min: number; typical: number; max: number } {
  const typical = (volts * capacityAh * depthOfDischarge(chemistry)) / CONSUMPTION[vehicle];
  return {
    min: Math.round(typical * 0.85),
    typical: Math.round(typical),
    max: Math.round(typical * 1.15),
  };
}
