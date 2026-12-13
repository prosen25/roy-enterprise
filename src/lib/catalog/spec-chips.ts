import type { CatalogProduct } from "@/lib/catalog/types";
import { CELL_FORMAT_LABEL, CHEMISTRY_SHORT } from "@/lib/catalog/taxonomy";

export type ChipIcon =
  "volt" | "capacity" | "chemistry" | "cycles" | "warranty" | "current" | "format" | "power";
export type Chip = { icon: ChipIcon; value: string; label: string };

const n = (v: number) => String(Number(v.toFixed(2)));

/** Up to `max` category-specific chips, e.g. `48 V · 30 Ah · LFP` (FR-CAT-04). */
export function specChips(p: CatalogProduct, max = 3): Chip[] {
  const chips: Chip[] = [];
  const push = (c: Chip | null) => c && chips.push(c);
  const volt =
    p.nominalVoltage !== null
      ? { icon: "volt" as const, value: `${n(p.nominalVoltage)} V`, label: "Voltage" }
      : null;
  const cap =
    p.capacityAh !== null
      ? { icon: "capacity" as const, value: `${n(p.capacityAh)} Ah`, label: "Capacity" }
      : null;
  const chem = p.chemistry
    ? {
        icon: "chemistry" as const,
        value: CHEMISTRY_SHORT[p.chemistry] ?? p.chemistry,
        label: "Chemistry",
      }
    : null;
  switch (p.categorySlug) {
    case "chargers":
      push(
        p.chargerOutputV !== null
          ? { icon: "volt", value: `${n(p.chargerOutputV)} V`, label: "Output voltage" }
          : null,
      );
      push(
        p.chargerCurrentA !== null
          ? { icon: "current", value: `${n(p.chargerCurrentA)} A`, label: "Output current" }
          : null,
      );
      push(chem);
      break;
    case "bms-electronics":
      push(
        p.configuration ? { icon: "format", value: p.configuration, label: "Configuration" } : null,
      );
      push(
        p.contDischargeA !== null
          ? { icon: "current", value: `${p.contDischargeA} A`, label: "Continuous current" }
          : null,
      );
      push(chem);
      break;
    case "ev-components":
      push(volt);
      push(
        p.controllerMaxA !== null
          ? { icon: "current", value: `${p.controllerMaxA} A`, label: "Max current" }
          : null,
      );
      push(
        p.motorPowerW !== null
          ? { icon: "power", value: `${p.motorPowerW} W`, label: "Motor power" }
          : null,
      );
      break;
    case "li-ion-cells":
      push(volt);
      push(cap);
      push(
        p.cellFormat
          ? {
              icon: "format",
              value: CELL_FORMAT_LABEL[p.cellFormat] ?? p.cellFormat,
              label: "Format",
            }
          : chem,
      );
      break;
    case "accessories-diy":
      push(p.connector ? { icon: "format", value: p.connector, label: "Type" } : null);
      break;
    default:
      push(volt);
      push(cap);
      push(chem);
  }
  if (chips.length < max && p.cycleLife)
    chips.push({ icon: "cycles", value: `${p.cycleLife} cycles`, label: "Cycle life" });
  if (chips.length < max)
    chips.push({
      icon: "warranty",
      value: p.warrantyMonths % 12 === 0 ? `${p.warrantyMonths / 12} yr` : `${p.warrantyMonths} mo`,
      label: "Warranty",
    });
  return chips.slice(0, max);
}
