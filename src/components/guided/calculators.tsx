"use client";

import { useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Field, Input, Label } from "@/components/ui/input";
import {
  APPLIANCES,
  applianceLoadW,
  backupProducts,
  backupSizing,
  estimateRangeKm,
  VEHICLES,
  type Vehicle,
} from "@/lib/battery-math";
import { formatINR } from "@/lib/catalog/price";
import { APPLICATION_META } from "@/lib/catalog/taxonomy";
import type { CatalogProduct } from "@/lib/catalog/types";
import { numberIn } from "@/lib/guided/finder-params";

const selectClass = "h-10 w-full rounded-md border border-border bg-white px-3 text-sm";

function ChemistrySelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <Label htmlFor={id}>Chemistry</Label>
      <select
        id={id}
        className={selectClass}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="LFP">LFP (LiFePO₄)</option>
        <option value="NMC">NMC (Li-ion)</option>
      </select>
    </div>
  );
}

export function BackupCalculator({ products }: { products: CatalogProduct[] }) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const [extra, setExtra] = useState("");
  const [hours, setHours] = useState("4");
  const [chem, setChem] = useState("LFP");

  const loadW = applianceLoadW(qty) + (numberIn(extra, "loadW") ?? 0);
  const h = numberIn(hours, "hours");
  const sizing = loadW > 0 && h ? backupSizing(loadW, h, chem) : null;
  const matches = sizing ? backupProducts(loadW, h!, chem, products) : [];

  return (
    <Card className="space-y-4 p-5">
      <h2 className="text-xl">Backup calculator</h2>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm text-neutral-500">How many of each will you run?</legend>
        {APPLIANCES.map((a) => (
          <div key={a.id} className="flex items-center justify-between gap-3">
            <label htmlFor={`calc-${a.id}`} className="text-sm font-medium">
              {a.label} <span className="text-neutral-500">({a.watts} W)</span>
            </label>
            <Input
              id={`calc-${a.id}`}
              type="number"
              inputMode="numeric"
              min={0}
              max={20}
              placeholder="0"
              className="w-20"
              value={qty[a.id] ?? ""}
              onChange={(e) =>
                setQty({
                  ...qty,
                  [a.id]: Math.max(0, Math.min(20, Math.floor(Number(e.target.value)))),
                })
              }
            />
          </div>
        ))}
      </fieldset>
      <Field
        id="calc-extra"
        label="Other load (W)"
        type="number"
        inputMode="numeric"
        min={0}
        value={extra}
        onChange={(e) => setExtra(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field
          id="calc-hours"
          label="Backup hours (1–12)"
          type="number"
          inputMode="decimal"
          min={1}
          max={12}
          value={hours}
          onChange={(e) => setHours(e.target.value)}
        />
        <ChemistrySelect id="calc-chem" value={chem} onChange={setChem} />
      </div>

      <div
        className="space-y-3 border-t border-border pt-4"
        aria-live="polite"
        data-testid="backup-result"
      >
        <p className="tabular text-sm">
          Total load: <strong>{loadW} W</strong>
        </p>
        {!sizing ? (
          <p className="text-sm text-neutral-500">
            Add a load and 1–12 hours to see the battery you need.
          </p>
        ) : (
          <>
            <p className="tabular font-heading text-2xl font-bold text-primary-700">
              {sizing.energyWh.toLocaleString("en-IN")} Wh
            </p>
            <table className="w-full text-sm">
              <caption className="sr-only">Capacity needed at each system voltage</caption>
              <thead>
                <tr className="border-b border-border text-left text-neutral-500">
                  <th scope="col" className="py-1 font-medium">
                    System
                  </th>
                  <th scope="col" className="py-1 font-medium">
                    Capacity
                  </th>
                  <th scope="col" className="py-1 font-medium">
                    Current
                  </th>
                </tr>
              </thead>
              <tbody className="tabular">
                {sizing.options.map((o) => (
                  <tr key={o.voltageV} className="border-b border-border">
                    <th scope="row" className="py-1 text-left font-semibold">
                      {o.voltageV} V
                      {o.voltageV === sizing.recommendedV && (
                        <span className="ml-2 text-xs text-primary-600">recommended</span>
                      )}
                    </th>
                    <td className="py-1">{o.capacityAh} Ah</td>
                    <td className="py-1">{o.currentA} A</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h3 className="font-sans text-sm font-semibold">Matching batteries</h3>
            {matches.length === 0 ? (
              <p className="text-sm">
                None in the catalogue.{" "}
                <Link href="/contact" className="font-semibold text-primary-600 underline">
                  Talk to us
                </Link>
                .
              </p>
            ) : (
              <ul className="space-y-1 text-sm">
                {matches.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3">
                    <Link href={`/product/${p.slug}`} className="text-primary-600 hover:underline">
                      {p.name}
                    </Link>
                    <span className="tabular shrink-0">{formatINR(p.price)}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </Card>
  );
}

export function RangeCalculator({ packs }: { packs: CatalogProduct[] }) {
  const [vehicle, setVehicle] = useState<Vehicle>("E_SCOOTER");
  const [slug, setSlug] = useState("");
  const [volts, setVolts] = useState("48");
  const [ah, setAh] = useState("30");
  const [chem, setChem] = useState("LFP");

  const pick = (value: string) => {
    setSlug(value);
    const p = packs.find((x) => x.slug === value);
    if (!p) return;
    setVolts(String(p.nominalVoltage));
    setAh(String(p.capacityAh));
    setChem(p.chemistry === "LFP" ? "LFP" : "NMC");
  };

  const v = numberIn(volts, "voltageV");
  const c = numberIn(ah, "capacityAh");
  const range = v && c ? estimateRangeKm(vehicle, v, c, chem) : null;

  return (
    <Card className="h-fit space-y-4 p-5">
      <h2 className="text-xl">Range calculator</h2>
      <div>
        <Label htmlFor="range-vehicle">Vehicle type</Label>
        <select
          id="range-vehicle"
          className={selectClass}
          value={vehicle}
          onChange={(e) => setVehicle(e.target.value as Vehicle)}
        >
          {VEHICLES.map((x) => (
            <option key={x} value={x}>
              {APPLICATION_META[x].label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <Label htmlFor="range-product">Pick a battery (optional)</Label>
        <select
          id="range-product"
          className={selectClass}
          value={slug}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">Enter my own values</option>
          {packs.map((p) => (
            <option key={p.id} value={p.slug}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field
          id="range-volts"
          label="Pack voltage (V)"
          type="number"
          inputMode="decimal"
          value={volts}
          onChange={(e) => {
            setVolts(e.target.value);
            setSlug("");
          }}
        />
        <Field
          id="range-ah"
          label="Capacity (Ah)"
          type="number"
          inputMode="decimal"
          value={ah}
          onChange={(e) => {
            setAh(e.target.value);
            setSlug("");
          }}
        />
      </div>
      <ChemistrySelect id="range-chem" value={chem} onChange={setChem} />
      <div className="border-t border-border pt-4" aria-live="polite" data-testid="range-result">
        {range ? (
          <>
            <p className="text-sm">Estimated range per charge</p>
            <p className="tabular font-heading text-2xl font-bold text-primary-700">
              {range.min}–{range.max} km
            </p>
            <p className="text-xs text-neutral-500">
              About {range.typical} km. Speed, load, terrain and temperature change the result.
            </p>
          </>
        ) : (
          <p className="text-sm text-neutral-500">Enter a voltage and capacity.</p>
        )}
      </div>
    </Card>
  );
}
