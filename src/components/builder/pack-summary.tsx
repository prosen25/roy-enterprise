import { BatteryCharging, Boxes, Gauge, Zap } from "lucide-react";
import { PackVisual } from "@/components/builder/pack-visual";
import { Badge } from "@/components/ui/badge";
import { SpecChip } from "@/components/ui/spec-chip";
import {
  packName,
  packSummary,
  PACK_LEAD_DAYS,
  type BuilderCell,
  type ComputedPack,
  type PackSpec,
} from "@/lib/battery-math/pack";
import { formatINR } from "@/lib/catalog/price";

/** Live summary and spec sheet (step 7). Every block has a set height: no layout shift (FR-PB). */
export function PackSummaryPanel({
  spec,
  cell,
  built,
}: {
  spec: PackSpec;
  cell: BuilderCell;
  built: ComputedPack;
}) {
  const wh = built.energyWh.toLocaleString("en-IN");
  const rows: [string, string][] = [
    ["Configuration", `${spec.series}S${spec.parallel}P · ${built.cells} cells`],
    ["Nominal voltage", `${built.nominalV} V`],
    ["Voltage range", `${built.minV} – ${built.maxV} V`],
    ["Capacity", `${built.capacityAh} Ah`],
    ["Energy", `${wh} Wh`],
    ["Max continuous current", `${built.maxContinuousA} A`],
    ["BMS", `${built.bmsA} A`],
    ["Weight (approx.)", `${built.weightKg.toFixed(1)} kg`],
    [
      "Size (approx.)",
      `${built.sizeMm.length} × ${built.sizeMm.width} × ${built.sizeMm.height} mm`,
    ],
  ];
  return (
    <div className="space-y-4">
      <PackVisual
        series={spec.series}
        parallel={spec.parallel}
        prismatic={cell.prismatic}
        chemistry={cell.chemistry}
      />
      <div>
        <p className="h-12 overflow-hidden font-heading font-bold text-primary-700">
          {packName(spec, built, cell)}
        </p>
        <p className="h-8 overflow-hidden text-xs text-neutral-500">
          {packSummary(spec, built, cell)}
        </p>
      </div>
      <div>
        <p className="tabular h-9 font-heading text-3xl font-bold text-primary-700">
          <span data-testid="pack-price">
            {built.errors.length ? "—" : formatINR(built.unitPrice)}
          </span>
        </p>
        <p className="text-xs text-neutral-500">
          Indicative price incl. GST · Built to order · ships in {PACK_LEAD_DAYS} working days
        </p>
      </div>
      <div className="h-24 overflow-y-auto text-sm" aria-live="polite" data-testid="pack-status">
        {built.errors.length > 0 ? (
          <ul role="alert" className="space-y-1 font-medium text-danger">
            {built.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        ) : built.standard ? (
          <Badge>Standard configuration</Badge>
        ) : (
          <div className="space-y-1">
            <Badge variant="warning">Custom engineering required</Badge>
            <ul className="text-xs text-neutral-500">
              {built.nonStandardReasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="flex h-14 flex-wrap content-start gap-1.5">
        <SpecChip icon={Zap} label="Voltage" value={`${built.nominalV} V`} />
        <SpecChip icon={BatteryCharging} label="Capacity" value={`${built.capacityAh} Ah`} />
        <SpecChip icon={Boxes} label="Energy" value={`${wh} Wh`} />
        <SpecChip icon={Gauge} label="Current" value={`${built.maxContinuousA} A`} />
      </div>
      <dl className="divide-y divide-border text-sm" data-testid="spec-sheet">
        {rows.map(([label, value]) => (
          <div key={label} className="flex h-8 items-center justify-between gap-3">
            <dt className="text-neutral-500">{label}</dt>
            <dd className="tabular whitespace-nowrap font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
