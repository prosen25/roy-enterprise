/** Battery Finder recommendation logic (SPEC §6.2 `recommend()`). */
import {
  backupCurrentA,
  backupEnergyWh,
  backupVoltage,
  CONSUMPTION,
  vehicleCurrentA,
  vehicleEnergyWh,
  vehicleVoltage,
  type BackupUse,
  type DeviceUse,
  type Vehicle,
} from "./requirement";
import { depthOfDischarge, sameVoltage } from "./voltage";

export type ChemistryPreference = "LFP" | "NMC" | "ANY";

type Common = {
  chemistry: ChemistryPreference;
  /** Rupees; null means no limit. */
  budget: number | null;
};

export type FinderInput = Common &
  (
    | { kind: "vehicle"; use: Vehicle; motorW: number; rangeKm: number }
    | { kind: "backup"; use: BackupUse; loadW: number; hours: number }
    | { kind: "device"; use: DeviceUse; voltageV: number; capacityAh: number }
  );

export type Requirement = {
  voltageV: number;
  energyWh: number;
  capacityAh: number;
  /** Continuous current; 0 when the Finder cannot know it (drone / robotics / portable). */
  currentA: number;
};

/** The product fields the Finder reads. */
export type FinderProduct = {
  categorySlug: string;
  applications: string[];
  price: number;
  priceOnRequest: boolean;
  chemistry: string | null;
  nominalVoltage: number | null;
  energyWh: number | null;
  contDischargeA: number | null;
  cycleLife: number | null;
  warrantyMonths: number;
};

export type Match<P> = {
  product: P;
  /** "Why this?" bullet points. */
  reasons: string[];
  /** Over the budget, but by no more than 15%. */
  overBudget: boolean;
};

const BUDGET_STRETCH = 1.15;

const matchesChemistry = (pref: ChemistryPreference, chemistry: string) =>
  pref === "ANY" || (pref === "LFP" ? chemistry === "LFP" : ["NMC", "LIPO"].includes(chemistry));

/**
 * The requirement for a given chemistry. Backup energy depends on the usable depth of discharge, so
 * with no preference each candidate is checked against its own chemistry (LFP is shown).
 */
export function finderRequirement(
  input: FinderInput,
  chemistry: string = input.chemistry === "NMC" ? "NMC" : "LFP",
): Requirement {
  let voltageV: number;
  let energy: number;
  let currentA: number;
  if (input.kind === "vehicle") {
    voltageV = vehicleVoltage(input.use, input.motorW);
    energy = vehicleEnergyWh(input.use, input.rangeKm);
    currentA = vehicleCurrentA(input.motorW, voltageV);
  } else if (input.kind === "backup") {
    voltageV = backupVoltage(input.use, input.loadW);
    energy = backupEnergyWh(input.loadW, input.hours, chemistry);
    currentA = backupCurrentA(input.loadW, voltageV);
  } else {
    voltageV = input.voltageV;
    energy = input.voltageV * input.capacityAh;
    currentA = 0;
  }
  const energyWh = Math.round(energy);
  return {
    voltageV,
    energyWh,
    capacityAh: Math.round((energy / voltageV) * 10) / 10,
    currentA: Math.round(currentA * 10) / 10,
  };
}

/** True when the product is a complete battery that covers the requirement. */
export function meetsRequirement(p: FinderProduct, need: Requirement): boolean {
  return (
    p.categorySlug !== "li-ion-cells" &&
    p.nominalVoltage !== null &&
    p.energyWh !== null &&
    p.contDischargeA !== null &&
    sameVoltage(need.voltageV, p.nominalVoltage) &&
    p.energyWh >= need.energyWh &&
    p.contDischargeA >= need.currentA
  );
}

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function whyThis(p: FinderProduct, need: Requirement, input: FinderInput, over: boolean) {
  const reasons: string[] = [];
  const spare = Math.round((p.energyWh! / need.energyWh - 1) * 100);
  reasons.push(
    `${p.nominalVoltage} V battery suits your ${Math.round(need.voltageV * 10) / 10} V system`,
  );
  reasons.push(
    spare > 0
      ? `${p.energyWh!.toLocaleString("en-IN")} Wh — ${spare}% more than you need`
      : `${p.energyWh!.toLocaleString("en-IN")} Wh — meets your energy need`,
  );
  if (input.kind === "vehicle") {
    const km = (p.energyWh! * depthOfDischarge(p.chemistry!)) / CONSUMPTION[input.use];
    reasons.push(`About ${Math.round(km)} km on a full charge`);
  }
  if (input.kind === "backup") {
    const hours = (p.energyWh! * depthOfDischarge(p.chemistry!) * 0.9) / input.loadW;
    reasons.push(`About ${Math.round(hours * 10) / 10} hours of backup at your load`);
  }
  if (need.currentA > 0) reasons.push(`Delivers ${p.contDischargeA} A continuously`);
  if (p.cycleLife)
    reasons.push(
      `${p.chemistry} cells rated for ${p.cycleLife.toLocaleString("en-IN")} charge cycles`,
    );
  reasons.push(
    p.warrantyMonths % 12 === 0
      ? `${p.warrantyMonths / 12}-year warranty`
      : `${p.warrantyMonths}-month warranty`,
  );
  if (over) reasons.push(`Slightly over your ${rupees(input.budget!)} budget`);
  return reasons;
}

/**
 * Candidates ranked by energy closest above the requirement, then price. Products within budget come
 * first; those up to 15% over are kept and flagged.
 */
export function recommend<P extends FinderProduct>(
  input: FinderInput,
  products: P[],
  limit = 3,
): Match<P>[] {
  const matches: Match<P>[] = [];
  for (const product of products) {
    if (!product.chemistry || !matchesChemistry(input.chemistry, product.chemistry)) continue;
    if (!product.applications.includes(input.use)) continue;
    const need = finderRequirement(input, product.chemistry);
    if (!meetsRequirement(product, need)) continue;
    let overBudget = false;
    if (input.budget !== null) {
      if (product.priceOnRequest || product.price > input.budget * BUDGET_STRETCH) continue;
      overBudget = product.price > input.budget;
    }
    matches.push({ product, overBudget, reasons: whyThis(product, need, input, overBudget) });
  }
  return matches
    .sort(
      (a, b) =>
        Number(a.overBudget) - Number(b.overBudget) ||
        a.product.energyWh! - b.product.energyWh! ||
        a.product.price - b.product.price,
    )
    .slice(0, limit);
}
