"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Link2, Save, ShoppingCart } from "lucide-react";
import { PackSummaryPanel } from "@/components/builder/pack-summary";
import { QtyStepper } from "@/components/cart/qty-stepper";
import { useCart } from "@/components/cart/cart-provider";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import {
  autoBmsRating,
  BMS_RATINGS,
  BMS_TYPE_LABELS,
  BMS_TYPES,
  CASING_LABELS,
  CASINGS,
  clampCounts,
  computePack,
  CONNECTOR_LABELS,
  CONNECTORS,
  countsForTarget,
  PACK_LIMITS,
  type BuilderCell,
  type PackPricing,
  type PackSpec,
} from "@/lib/battery-math/pack";
import { specToQuery } from "@/lib/builder/params";
import { formatINR } from "@/lib/catalog/price";
import { saveConfigAction } from "@/server/actions/builder";

type Props = {
  cells: BuilderCell[];
  pricing: PackPricing;
  initial: PackSpec;
  /** A signed-in customer can save. */
  signedIn: boolean;
  /** Admins design but cannot shop or save. */
  isAdmin: boolean;
  quotesEnabled: boolean;
};

const choice =
  "flex cursor-pointer items-start gap-2 rounded-md border border-border p-3 text-sm has-[:checked]:border-primary-600 has-[:checked]:bg-primary-100";

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-lg border border-border bg-white p-5 shadow-card">
      <legend className="sr-only">{title}</legend>
      <h2 className="mb-3 text-lg" aria-hidden>
        {n}. {title}
      </h2>
      {children}
    </fieldset>
  );
}

function Radios<T extends string>({
  name,
  options,
  labels,
  value,
  note,
  onChange,
}: {
  name: string;
  options: readonly T[];
  labels: Record<T, string>;
  value: T;
  note?: (v: T) => string;
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map((o) => (
        <label key={o} className={choice}>
          <input
            type="radio"
            name={name}
            className="mt-1 accent-primary-600"
            checked={value === o}
            onChange={() => onChange(o)}
          />
          <span>
            <span className="block font-semibold">{labels[o]}</span>
            {note && <span className="block text-xs text-neutral-500">{note(o)}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}

/** A text box that only passes on positive numbers, so it can be cleared while typing. */
function NumberField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        inputMode="decimal"
        className="tabular w-36"
        value={draft ?? String(value)}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          const text = e.target.value.replace(/[^\d.]/g, "");
          setDraft(text);
          const n = Number(text);
          if (n > 0 && n <= 2000) onChange(n);
        }}
      />
    </div>
  );
}

export function PackBuilder({ cells, pricing, initial, signedIn, isAdmin, quotesEnabled }: Props) {
  const router = useRouter();
  const cart = useCart();
  const [spec, setSpec] = useState(initial);
  /** A BMS rating above the automatic one, chosen by the customer. */
  const [pickedBms, setPickedBms] = useState(
    initial.bmsA > autoBmsRating(initial.targetA) ? initial.bmsA : 0,
  );
  const [mode, setMode] = useState<"counts" | "target">("counts");
  const [target, setTarget] = useState({ v: 48, ah: 30 });
  const [shared, setShared] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const cell = cells.find((c) => c.code === spec.cell) ?? cells[0]!;
  const autoA = autoBmsRating(spec.targetA);
  const current: PackSpec = { ...spec, cell: cell.code, bmsA: Math.max(autoA, pickedBms) };
  const built = computePack(current, cell, pricing);
  const query = specToQuery(current);
  const buildable = built.errors.length === 0;

  // The address bar always describes the pack, so it survives a reload or signing in.
  useEffect(() => {
    window.history.replaceState(null, "", `/pack-builder?${query}`);
    setShared(null);
  }, [query]);

  const update = (patch: Partial<PackSpec>) => setSpec((s) => ({ ...s, ...patch }));

  const retarget = (next: { v: number; ah: number }, forCell = cell) => {
    setTarget(next);
    update({ cell: forCell.code, ...countsForTarget(next.v, next.ah, forCell) });
  };

  const save = (share: boolean) => {
    if (!signedIn) {
      router.push(`/login?callbackUrl=${encodeURIComponent(`/pack-builder?${query}`)}`);
      return;
    }
    start(async () => {
      const r = await saveConfigAction(current);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      const url = `${window.location.origin}/pack-builder/${r.shareCode}`;
      setShared(url);
      if (!share) toast.success(r.created ? "Pack saved" : "You had already saved this pack");
      else
        await navigator.clipboard.writeText(url).then(
          () => toast.success("Link copied"),
          () => toast.info("Copy the link shown below the buttons."),
        );
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
      <div className="space-y-4">
        <Step n={1} title="Cell">
          <div className="grid gap-2 sm:grid-cols-2">
            {cells.map((c) => (
              <label key={c.code} className={choice}>
                <input
                  type="radio"
                  name="cell"
                  className="mt-1 accent-primary-600"
                  checked={cell.code === c.code}
                  onChange={() =>
                    mode === "target" ? retarget(target, c) : update({ cell: c.code })
                  }
                />
                <span>
                  <span className="block font-semibold">{c.name}</span>
                  <span className="block text-xs text-neutral-500">
                    {c.nominalV} V · {c.capacityAh} Ah · {c.maxA} A max
                  </span>
                </span>
              </label>
            ))}
          </div>
        </Step>

        <Step n={2} title="Configuration">
          <div className="mb-3 flex gap-4 text-sm">
            {(
              [
                ["counts", "Series and parallel"],
                ["target", "Target voltage / capacity"],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="mode"
                  className="accent-primary-600"
                  checked={mode === value}
                  onChange={() => {
                    setMode(value);
                    if (value === "target")
                      retarget({ v: built.nominalV, ah: built.capacityAh }, cell);
                  }}
                />
                {label}
              </label>
            ))}
          </div>
          <div className="min-h-[4.25rem]">
            {mode === "counts" ? (
              <div className="flex flex-wrap gap-6">
                {(
                  [
                    ["series", "Series (S)", "series count", PACK_LIMITS.series[1]],
                    [
                      "parallel",
                      "Parallel (P)",
                      "parallel count",
                      clampCounts(spec.series, PACK_LIMITS.parallel[1]).parallel,
                    ],
                  ] as const
                ).map(([key, label, noun, max]) => (
                  <div key={key}>
                    <p className="mb-1 text-sm font-medium">{label}</p>
                    <QtyStepper
                      value={spec[key]}
                      max={max}
                      label={label}
                      noun={noun}
                      onChange={(n) =>
                        update(
                          clampCounts(
                            key === "series" ? n : spec.series,
                            key === "parallel" ? n : spec.parallel,
                          ),
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-end gap-4">
                <NumberField
                  id="target-v"
                  label="Target voltage (V)"
                  value={target.v}
                  onChange={(v) => retarget({ ...target, v })}
                />
                <NumberField
                  id="target-ah"
                  label="Target capacity (Ah)"
                  value={target.ah}
                  onChange={(ah) => retarget({ ...target, ah })}
                />
                {/* The hard limits can leave the result short of the target, so show it. */}
                <p className="tabular pb-2 text-sm font-semibold text-primary-700">
                  = {spec.series}S {spec.parallel}P ({built.nominalV} V, {built.capacityAh} Ah)
                </p>
              </div>
            )}
          </div>
        </Step>

        <Step n={3} title="Current">
          <div className="flex flex-wrap gap-4">
            <NumberField
              id="target-current"
              label="Continuous current (A)"
              value={spec.targetA}
              onChange={(targetA) => update({ targetA })}
            />
            <div>
              <Label htmlFor="bms-rating">BMS rating</Label>
              <select
                id="bms-rating"
                className="h-10 w-44 rounded-md border border-border bg-white px-3 text-sm"
                value={current.bmsA}
                onChange={(e) => setPickedBms(Number(e.target.value))}
              >
                {BMS_RATINGS.filter((r) => r >= autoA).map((r) => (
                  <option key={r} value={r}>
                    {r} A{r === autoA ? " (automatic)" : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Step>

        <Step n={4} title="BMS">
          <Radios
            name="bmsType"
            options={BMS_TYPES}
            labels={BMS_TYPE_LABELS}
            value={spec.bmsType}
            note={(t) =>
              t === "SMART_BT" ? `Phone monitoring, +${formatINR(pricing.smartBms)}` : "Included"
            }
            onChange={(bmsType) => update({ bmsType })}
          />
        </Step>

        <Step n={5} title="Casing">
          <Radios
            name="casing"
            options={CASINGS}
            labels={CASING_LABELS}
            value={spec.casing}
            onChange={(casing) => update({ casing })}
          />
        </Step>

        <Step n={6} title="Connector">
          <Radios
            name="connector"
            options={CONNECTORS}
            labels={CONNECTOR_LABELS}
            value={spec.connector}
            onChange={(connector) => update({ connector })}
          />
        </Step>
      </div>

      <aside
        id="review"
        className="h-fit scroll-mt-20 space-y-4 rounded-lg border border-border bg-white p-5 shadow-card lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto"
        aria-labelledby="review-heading"
        data-testid="pack-review"
      >
        <h2 id="review-heading" className="text-lg">
          7. Review
        </h2>
        <PackSummaryPanel spec={current} cell={cell} built={built} />
        <div className="space-y-2">
          {!built.standard && buildable ? (
            <>
              {quotesEnabled ? (
                <Button asChild className="w-full">
                  <Link href="/contact">Request quote</Link>
                </Button>
              ) : (
                <Button className="w-full" disabled aria-describedby="quote-note">
                  Request quote
                </Button>
              )}
            </>
          ) : (
            <Button
              className="w-full"
              disabled={!cart.enabled || isAdmin || !buildable || pending}
              onClick={() => start(async () => void (await cart.addPack(current)))}
            >
              <ShoppingCart className="h-4 w-4" aria-hidden /> Add to cart
            </Button>
          )}
          <p id="quote-note" className="h-4 text-center text-xs text-neutral-500">
            {!built.standard && buildable && !quotesEnabled && "Quotes are available soon."}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              disabled={isAdmin || !buildable || pending}
              onClick={() => save(false)}
            >
              <Save className="h-4 w-4" aria-hidden /> Save
            </Button>
            <Button
              variant="outline"
              disabled={isAdmin || !buildable || pending}
              onClick={() => save(true)}
            >
              <Link2 className="h-4 w-4" aria-hidden /> Share link
            </Button>
          </div>
          {!signedIn && !isAdmin && (
            <p className="text-center text-xs text-neutral-500">Log in to save or share a pack.</p>
          )}
          {shared && (
            <div>
              <Label htmlFor="share-url">Share link to this pack</Label>
              <Input
                id="share-url"
                readOnly
                value={shared}
                onFocus={(e) => e.currentTarget.select()}
              />
            </div>
          )}
        </div>
      </aside>

      {/* On narrow screens the summary is below the choices, so the price follows along. */}
      <div
        data-sticky-buy
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-border bg-white px-4 py-3 shadow-card lg:hidden"
      >
        <span className="tabular font-heading text-lg font-bold text-primary-700">
          {buildable ? formatINR(built.unitPrice) : "Check the pack"}
        </span>
        <Button asChild variant="secondary">
          <a href="#review">Review</a>
        </Button>
      </div>
    </div>
  );
}
