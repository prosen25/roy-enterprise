/** Backup calculator (SPEC §6.2). The range calculator is `estimateRangeKm` in ./requirement. */
import { meetsRequirement, type FinderProduct } from "./finder";
import { backupCurrentA, backupEnergyWh, backupVoltage } from "./requirement";

export const BACKUP_VOLTAGES = [12.8, 25.6, 51.2] as const;

export function backupSizing(loadW: number, hours: number, chemistry: string) {
  const energy = backupEnergyWh(loadW, hours, chemistry);
  return {
    energyWh: Math.round(energy),
    recommendedV: backupVoltage("INVERTER", loadW),
    options: BACKUP_VOLTAGES.map((voltageV) => ({
      voltageV,
      capacityAh: Math.ceil(energy / voltageV),
      currentA: Math.round(backupCurrentA(loadW, voltageV) * 10) / 10,
    })),
  };
}

/** Inverter / solar batteries that cover the load at any of the three voltages. */
export function backupProducts<P extends FinderProduct>(
  loadW: number,
  hours: number,
  chemistry: string,
  products: P[],
  limit = 3,
): P[] {
  const sizing = backupSizing(loadW, hours, chemistry);
  return products
    .filter(
      (p) =>
        p.chemistry === chemistry &&
        p.applications.some((a) => a === "INVERTER" || a === "SOLAR") &&
        sizing.options.some((o) => meetsRequirement(p, { ...o, energyWh: sizing.energyWh })),
    )
    .sort(
      (a, b) =>
        // The voltage recommended for this load first, then the closest size, then price.
        Number(a.nominalVoltage !== sizing.recommendedV) -
          Number(b.nominalVoltage !== sizing.recommendedV) ||
        a.energyWh! - b.energyWh! ||
        a.price - b.price,
    )
    .slice(0, limit);
}
