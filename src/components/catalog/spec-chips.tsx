import {
  BatteryFull,
  FlaskConical,
  Gauge,
  Layers,
  Plug,
  Repeat,
  ShieldCheck,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { SpecChip } from "@/components/ui/spec-chip";
import { specChips, type ChipIcon } from "@/lib/catalog/spec-chips";
import type { CatalogProduct } from "@/lib/catalog/types";

const ICONS: Record<ChipIcon, LucideIcon> = {
  volt: Zap,
  capacity: BatteryFull,
  chemistry: FlaskConical,
  cycles: Repeat,
  warranty: ShieldCheck,
  current: Gauge,
  format: Layers,
  power: Plug,
};

export function ProductSpecChips({ product, max = 3 }: { product: CatalogProduct; max?: number }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Key specifications">
      {specChips(product, max).map((c) => (
        <li key={c.label + c.value}>
          <SpecChip icon={ICONS[c.icon]} value={c.value} label={c.label} />
        </li>
      ))}
    </ul>
  );
}
