"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Facets, FacetOption, Filters, Range } from "@/lib/catalog/filters";
import { PARAM } from "@/lib/catalog/filters";
import {
  APPLICATION_META,
  CELL_FORMAT_LABEL,
  CHEMISTRY_LABEL,
  type ApplicationKey,
} from "@/lib/catalog/taxonomy";

type Props = {
  facets: Facets;
  filters: Filters;
  /** Query params to carry through unchanged (q, sort). */
  carry: Record<string, string>;
  categoryNames: Record<string, string>;
  hide: { category?: boolean; application?: boolean };
  activeCount: number;
};

const fmtNum = (n: number) => String(Number(n.toFixed(2)));

function Group({
  title,
  children,
  defaultOpen = true,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details open={defaultOpen} className="border-b border-border py-3">
      <summary className="cursor-pointer select-none text-sm font-semibold text-primary-700">
        {title}
      </summary>
      <div className="mt-2 space-y-1.5">{children}</div>
    </details>
  );
}

function Options({
  name,
  options,
  label,
}: {
  name: string;
  options: FacetOption[];
  label: (v: string) => string;
}) {
  return (
    <ul className="space-y-1">
      {options.map((o) => (
        <li key={o.value}>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              name={name}
              value={o.value}
              defaultChecked={o.selected}
              className="h-4 w-4 rounded border-border accent-primary-600"
            />
            <span className="flex-1">{label(o.value)}</span>
            <span className="tabular text-xs text-neutral-500">{o.count}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

function RangeInputs({
  minName,
  maxName,
  range,
  minVal,
  maxVal,
  unit,
}: {
  minName: string;
  maxName: string;
  range: Range;
  minVal?: number;
  maxVal?: number;
  unit: string;
}) {
  if (!range) return null;
  const cls = "h-9 w-full rounded-md border border-border bg-white px-2 text-sm tabular";
  return (
    <div className="flex items-center gap-2">
      <input
        type="number"
        name={minName}
        min={0}
        step="any"
        inputMode="decimal"
        defaultValue={minVal}
        placeholder={fmtNum(range.min)}
        aria-label={`Minimum ${unit}`}
        className={cls}
      />
      <span className="text-neutral-500">–</span>
      <input
        type="number"
        name={maxName}
        min={0}
        step="any"
        inputMode="decimal"
        defaultValue={maxVal}
        placeholder={fmtNum(range.max)}
        aria-label={`Maximum ${unit}`}
        className={cls}
      />
      <span className="text-xs text-neutral-500">{unit}</span>
    </div>
  );
}

/**
 * Faceted filters (FR-CAT-03). A plain GET form: changes are pushed to the URL, so results can be
 * reloaded and shared; the Apply button covers browsers without JavaScript.
 */
export function FilterPanel({ facets, filters, carry, categoryNames, hide, activeCount }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const formRef = useRef<HTMLFormElement>(null);
  const lastFocus = useRef<{ name: string; value: string } | null>(null);
  // Uncontrolled inputs take their state from the URL, so remount the form whenever the URL changes
  // and put keyboard focus back on the option that was just toggled.
  const urlKey = useSearchParams().toString();
  useEffect(() => {
    const t = lastFocus.current;
    lastFocus.current = null;
    if (!t) return;
    const el = Array.from(formRef.current?.elements ?? []).find(
      (e): e is HTMLInputElement =>
        e instanceof HTMLInputElement && e.name === t.name && e.value === t.value,
    );
    el?.focus();
  }, [urlKey]);

  function apply() {
    const form = formRef.current;
    if (!form) return;
    const sp = new URLSearchParams();
    for (const [k, v] of new FormData(form).entries()) {
      if (typeof v === "string" && v.trim() !== "") sp.append(k, v);
    }
    router.push(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false });
  }

  const f = filters;
  return (
    <form
      ref={formRef}
      method="get"
      action={pathname}
      aria-label="Filters"
      key={urlKey}
      onChange={(e) => {
        const t = e.target;
        if (t instanceof HTMLInputElement && (t.type === "checkbox" || t.type === "radio"))
          lastFocus.current = { name: t.name, value: t.value };
        apply();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
    >
      {Object.entries(carry).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <div className="flex items-center justify-between pb-2">
        <h2 className="flex items-center gap-2 text-base">
          <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filters
          {activeCount > 0 && (
            <span className="tabular text-xs text-neutral-500">({activeCount})</span>
          )}
        </h2>
        {activeCount > 0 && (
          <button
            type="button"
            className="text-xs font-medium text-primary-600 underline"
            onClick={() => {
              const sp = new URLSearchParams(carry);
              router.push(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false });
            }}
          >
            Clear all
          </button>
        )}
      </div>

      {!hide.category && facets.category.length > 1 && (
        <Group title="Category">
          <Options
            name={PARAM.category}
            options={facets.category}
            label={(v) => categoryNames[v] ?? v}
          />
        </Group>
      )}
      {!hide.application && facets.application.length > 0 && (
        <Group title="Application" defaultOpen={false}>
          <Options
            name={PARAM.application}
            options={facets.application}
            label={(v) => APPLICATION_META[v as ApplicationKey]?.label ?? v}
          />
        </Group>
      )}
      {facets.chemistry.length > 0 && (
        <Group title="Chemistry">
          <Options
            name={PARAM.chemistry}
            options={facets.chemistry}
            label={(v) => CHEMISTRY_LABEL[v] ?? v}
          />
        </Group>
      )}
      {facets.voltage.length > 0 && (
        <Group title="Nominal voltage">
          <Options
            name={PARAM.voltage}
            options={facets.voltage}
            label={(v) => `${fmtNum(Number(v))} V`}
          />
        </Group>
      )}
      {facets.capacity && (
        <Group title="Capacity">
          <RangeInputs
            minName={PARAM.capacityMin}
            maxName={PARAM.capacityMax}
            range={facets.capacity}
            minVal={f.capacityMin}
            maxVal={f.capacityMax}
            unit="Ah"
          />
        </Group>
      )}
      {facets.energy && (
        <Group title="Energy" defaultOpen={false}>
          <RangeInputs
            minName={PARAM.energyMin}
            maxName={PARAM.energyMax}
            range={facets.energy}
            minVal={f.energyMin}
            maxVal={f.energyMax}
            unit="Wh"
          />
        </Group>
      )}
      {facets.cellFormat.length > 0 && (
        <Group title="Cell format" defaultOpen={false}>
          <Options
            name={PARAM.cellFormat}
            options={facets.cellFormat}
            label={(v) => CELL_FORMAT_LABEL[v] ?? v}
          />
        </Group>
      )}
      {facets.discharge && (
        <Group title="Continuous discharge" defaultOpen={false}>
          <RangeInputs
            minName={PARAM.dischargeMin}
            maxName={PARAM.dischargeMax}
            range={facets.discharge}
            minVal={f.dischargeMin}
            maxVal={f.dischargeMax}
            unit="A"
          />
        </Group>
      )}
      {facets.cycles.length > 0 && (
        <Group title="Cycle life" defaultOpen={false}>
          <ul className="space-y-1">
            {facets.cycles.map((o) => (
              <li key={o.value}>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name={PARAM.cycleMin}
                    value={o.value}
                    defaultChecked={o.selected}
                    className="h-4 w-4 accent-primary-600"
                  />
                  <span className="flex-1">{Number(o.value).toLocaleString("en-IN")}+ cycles</span>
                  <span className="tabular text-xs text-neutral-500">{o.count}</span>
                </label>
              </li>
            ))}
          </ul>
        </Group>
      )}
      {(facets.bms > 0 || facets.smartBms > 0 || f.bms || f.smartBms) && (
        <Group title="BMS" defaultOpen={false}>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              name={PARAM.bms}
              value="1"
              defaultChecked={f.bms}
              className="h-4 w-4 accent-primary-600"
            />
            <span className="flex-1">BMS included</span>
            <span className="tabular text-xs text-neutral-500">{facets.bms}</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              name={PARAM.smartBms}
              value="1"
              defaultChecked={f.smartBms}
              className="h-4 w-4 accent-primary-600"
            />
            <span className="flex-1">Smart BMS (Bluetooth)</span>
            <span className="tabular text-xs text-neutral-500">{facets.smartBms}</span>
          </label>
        </Group>
      )}
      {facets.connector.length > 0 && (
        <Group title="Connector" defaultOpen={false}>
          <Options name={PARAM.connector} options={facets.connector} label={(v) => v} />
        </Group>
      )}
      {facets.certification.length > 0 && (
        <Group title="Certification" defaultOpen={false}>
          <Options name={PARAM.certification} options={facets.certification} label={(v) => v} />
        </Group>
      )}
      {facets.warranty.length > 0 && (
        <Group title="Warranty" defaultOpen={false}>
          <ul className="space-y-1">
            {facets.warranty.map((o) => (
              <li key={o.value}>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name={PARAM.warrantyMinYears}
                    value={o.value}
                    defaultChecked={o.selected}
                    className="h-4 w-4 accent-primary-600"
                  />
                  <span className="flex-1">
                    {o.value}+ year{o.value === "1" ? "" : "s"}
                  </span>
                  <span className="tabular text-xs text-neutral-500">{o.count}</span>
                </label>
              </li>
            ))}
          </ul>
        </Group>
      )}
      {facets.price && (
        <Group title="Price">
          <RangeInputs
            minName={PARAM.priceMin}
            maxName={PARAM.priceMax}
            range={facets.price}
            minVal={f.priceMin}
            maxVal={f.priceMax}
            unit="₹"
          />
        </Group>
      )}
      <Group title="Availability">
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            name={PARAM.inStock}
            value="1"
            defaultChecked={f.inStock}
            className="h-4 w-4 accent-primary-600"
          />
          <span className="flex-1">In stock only</span>
          <span className="tabular text-xs text-neutral-500">{facets.inStock}</span>
        </label>
      </Group>

      <noscript>
        <Button type="submit" className="mt-3 w-full">
          Apply filters
        </Button>
      </noscript>
    </form>
  );
}
