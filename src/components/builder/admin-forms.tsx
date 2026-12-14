"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import type { BuilderCell, PackPricing } from "@/lib/battery-math/pack";
import { saveCellAction, updatePricingAction, type AdminState } from "@/server/actions/builder";

const Status = ({ state }: { state: AdminState }) => (
  <p aria-live="polite" className="text-sm font-medium">
    {state?.error && <span className="text-danger">{state.error}</span>}
    {state?.ok && <span className="text-primary-700">{state.ok}</span>}
  </p>
);

function Field({
  form,
  name,
  label,
  value,
  text,
}: {
  form: string;
  name: string;
  label: string;
  value: string | number;
  text?: boolean;
}) {
  const id = `${form}-${name}`;
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        defaultValue={value}
        type={text ? "text" : "number"}
        step={text ? undefined : "any"}
        required
      />
    </div>
  );
}

const PRICE_FIELDS: [name: string, label: string, get: (p: PackPricing) => number][] = [
  ["bmsBase", "BMS base (₹)", (p) => p.bmsBase],
  ["bmsPerSeries", "BMS per series cell (₹)", (p) => p.bmsPerSeries],
  ["bmsFactors.30", "30 A BMS factor", (p) => p.bmsFactors["30"]],
  ["bmsFactors.40", "40 A BMS factor", (p) => p.bmsFactors["40"]],
  ["bmsFactors.60", "60 A BMS factor", (p) => p.bmsFactors["60"]],
  ["bmsFactors.100", "100 A BMS factor", (p) => p.bmsFactors["100"]],
  ["bmsFactors.150", "150 A BMS factor", (p) => p.bmsFactors["150"]],
  ["smartBms", "Smart Bluetooth extra (₹)", (p) => p.smartBms],
  ["casing.HEAT_SHRINK", "Heat-shrink casing (₹)", (p) => p.casing.HEAT_SHRINK],
  ["casing.ABS", "ABS casing (₹)", (p) => p.casing.ABS],
  ["casing.ALUMINIUM", "Aluminium casing (₹)", (p) => p.casing.ALUMINIUM],
  ["aluminiumPerCell", "Aluminium extra per cell (₹)", (p) => p.aluminiumPerCell],
  ["connector.XT60", "XT60 connector (₹)", (p) => p.connector.XT60],
  ["connector.XT90", "XT90 connector (₹)", (p) => p.connector.XT90],
  ["connector.SB50", "Anderson SB50 (₹)", (p) => p.connector.SB50],
  ["connector.M8", "M8 terminals (₹)", (p) => p.connector.M8],
  ["assemblyBase", "Assembly base (₹)", (p) => p.assemblyBase],
  ["assemblyPerCell", "Assembly per cell (₹)", (p) => p.assemblyPerCell],
  ["marginPct", "Margin (%)", (p) => p.marginPct],
  ["gstPct", "GST (%)", (p) => p.gstPct],
];

export function PricingForm({ pricing }: { pricing: PackPricing }) {
  const [state, action, pending] = useActionState(updatePricingAction, undefined);
  return (
    <form action={action} className="space-y-4" aria-label="Price inputs">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {PRICE_FIELDS.map(([name, label, get]) => (
          <Field key={name} form="price" name={name} label={label} value={get(pricing)} />
        ))}
      </div>
      <Button type="submit" loading={pending}>
        Save price inputs
      </Button>
      <Status state={state} />
    </form>
  );
}

export type AdminCell = BuilderCell & { id: string; isActive: boolean };

/** Edit one cell option, or add one when `cell` is omitted. */
export function CellForm({ cell }: { cell?: AdminCell }) {
  const [state, action, pending] = useActionState(saveCellAction, undefined);
  const form = cell?.code ?? "new";
  const num = (name: keyof BuilderCell, label: string) => (
    <Field form={form} name={name} label={label} value={(cell?.[name] as number) ?? ""} />
  );
  const check = (name: string, label: string, on: boolean) => (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={on} className="accent-primary-600" />
      {label}
    </label>
  );
  return (
    <form action={action} className="space-y-4" aria-label={cell?.name ?? "New cell"}>
      <input type="hidden" name="id" value={cell?.id ?? ""} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Field form={form} name="name" label="Name" value={cell?.name ?? ""} text />
        <Field form={form} name="code" label="Code" value={cell?.code ?? ""} text />
        <div>
          <Label htmlFor={`${form}-chemistry`}>Chemistry</Label>
          <select
            id={`${form}-chemistry`}
            name="chemistry"
            defaultValue={cell?.chemistry ?? "NMC"}
            className="h-10 w-full rounded-md border border-border bg-white px-3 text-sm"
          >
            <option value="NMC">NMC</option>
            <option value="LFP">LFP</option>
          </select>
        </div>
        {num("costRupees", "Cost per cell (₹)")}
        {num("nominalV", "Nominal voltage (V)")}
        {num("capacityAh", "Capacity (Ah)")}
        {num("maxA", "Max continuous (A)")}
        {num("weightG", "Weight (g)")}
        {num("widthMm", "Width (mm)")}
        {num("depthMm", "Depth (mm)")}
        {num("heightMm", "Height (mm)")}
      </div>
      <div className="flex flex-wrap gap-6">
        {check("prismatic", "Prismatic", cell?.prismatic ?? false)}
        {check("isActive", "Offered in the Builder", cell?.isActive ?? true)}
      </div>
      <Button type="submit" variant="secondary" loading={pending}>
        {cell ? "Save cell" : "Add cell"}
      </Button>
      <Status state={state} />
    </form>
  );
}
