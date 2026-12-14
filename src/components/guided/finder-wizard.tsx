"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BatteryLevel } from "@/components/ui/battery-level";
import { Field, Input, Label } from "@/components/ui/input";
import { APPLIANCES, applianceLoadW, MOTOR_WATTS } from "@/lib/battery-math";
import { formatINR } from "@/lib/catalog/price";
import {
  FINDER_USES,
  formatAppliances,
  LIMITS,
  numberIn,
  type FinderUse,
} from "@/lib/guided/finder-params";

type Step = "use" | "motor" | "range" | "load" | "hours" | "pack" | "chemistry" | "budget";

const stepsFor = (use: FinderUse | null): Step[] => {
  const middle: Step[] =
    use === "INVERTER" || use === "SOLAR"
      ? ["load", "hours"]
      : use === "DRONE" || use === "ROBOTICS" || use === "PORTABLE"
        ? ["pack"]
        : ["motor", "range"];
  return ["use", ...middle, "chemistry", "budget"];
};

const QUESTIONS: Record<Step, string> = {
  use: "What will you power?",
  motor: "How powerful is the motor?",
  range: "How far do you want to go on one charge?",
  load: "What do you want to back up?",
  hours: "How many hours of backup do you need?",
  pack: "What voltage and capacity do you need?",
  chemistry: "Which chemistry do you prefer?",
  budget: "What is your budget?",
};

function Choice({
  name,
  value,
  checked,
  onChange,
  children,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-md border border-border bg-white px-3 py-3 text-sm font-medium has-[:checked]:border-primary-600 has-[:checked]:bg-primary-100">
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="accent-primary-600"
      />
      {children}
    </label>
  );
}

function Slider({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  display,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <p className="tabular font-heading text-3xl font-bold text-primary-700" aria-hidden>
        {display}
      </p>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary-600"
      />
    </div>
  );
}

export function FinderWizard() {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [use, setUse] = useState<FinderUse | null>(null);
  const [motorW, setMotorW] = useState("");
  const [rangeKm, setRangeKm] = useState(50);
  const [appliances, setAppliances] = useState<Record<string, number>>({});
  const [customW, setCustomW] = useState("");
  const [hours, setHours] = useState(3);
  const [voltMode, setVoltMode] = useState<"v" | "s">("v");
  const [volts, setVolts] = useState("");
  const [ah, setAh] = useState("");
  const [chem, setChem] = useState("ANY");
  const [noLimit, setNoLimit] = useState(true);
  const [budget, setBudget] = useState(50_000);
  const [pending, start] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);

  const steps = stepsFor(use);
  const step = steps[index]!;
  const total = applianceLoadW(appliances);

  useEffect(() => {
    // Move focus to the new question so keyboard and screen-reader users follow along.
    if (index > 0) heading.current?.focus();
  }, [index]);

  const answered: Record<Step, boolean> = {
    use: use !== null,
    motor: motorW !== "",
    range: true,
    load: customW ? numberIn(customW, "loadW") !== null : total > 0,
    hours: true,
    pack:
      numberIn(volts, voltMode === "v" ? "voltageV" : "series") !== null &&
      numberIn(ah, "capacityAh") !== null,
    chemistry: true,
    budget: true,
  };

  const finish = () => {
    const q = new URLSearchParams({ use: use! });
    if (steps.includes("motor")) {
      q.set("w", motorW);
      q.set("km", String(rangeKm));
    }
    if (steps.includes("load")) {
      if (customW) q.set("load", customW);
      else q.set("a", formatAppliances(appliances));
      q.set("h", String(hours));
    }
    if (steps.includes("pack")) {
      q.set(voltMode, volts);
      q.set("ah", ah);
    }
    q.set("chem", chem);
    if (!noLimit) q.set("budget", String(budget));
    start(() => router.push(`/battery-finder?${q}`));
  };

  const next = (e: React.FormEvent) => {
    e.preventDefault();
    if (!answered[step]) return;
    if (step === "use" && use === "OTHER") start(() => router.push("/battery-finder?use=OTHER"));
    else if (index === steps.length - 1) finish();
    else setIndex(index + 1);
  };

  return (
    <Card className="mx-auto max-w-2xl p-5 sm:p-8">
      <form onSubmit={next} className="space-y-6" noValidate>
        <div className="flex items-center gap-3">
          <BatteryLevel
            value={((index + 1) / steps.length) * 100}
            tone="primary"
            label={`Step ${index + 1} of ${steps.length}`}
          />
          <p className="text-xs font-semibold text-neutral-500" aria-hidden>
            Step {index + 1} of {steps.length}
          </p>
        </div>
        <h2 ref={heading} tabIndex={-1} className="text-xl">
          {QUESTIONS[step]}
        </h2>

        {step === "use" && (
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="sr-only">{QUESTIONS.use}</legend>
            {FINDER_USES.map((u) => (
              <Choice
                key={u.value}
                name="use"
                value={u.value}
                checked={use === u.value}
                onChange={(v) => setUse(v as FinderUse)}
              >
                {u.label}
              </Choice>
            ))}
          </fieldset>
        )}

        {step === "motor" && (
          <fieldset className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <legend className="sr-only">Motor power</legend>
            {MOTOR_WATTS.map((w) => (
              <Choice
                key={w}
                name="motor"
                value={String(w)}
                checked={motorW === String(w)}
                onChange={setMotorW}
              >
                {w >= 3000 ? "3000 W+" : `${w} W`}
              </Choice>
            ))}
          </fieldset>
        )}

        {step === "range" && (
          <Slider
            id="range"
            label="Range per charge"
            value={rangeKm}
            min={LIMITS.rangeKm[0]}
            max={LIMITS.rangeKm[1]}
            step={5}
            display={`${rangeKm} km`}
            onChange={setRangeKm}
          />
        )}

        {step === "load" && (
          <div className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm text-neutral-500">
                Enter how many of each you want to run.
              </legend>
              {APPLIANCES.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-3">
                  <label htmlFor={`appliance-${a.id}`} className="text-sm font-medium">
                    {a.label} <span className="text-neutral-500">({a.watts} W)</span>
                  </label>
                  <Input
                    id={`appliance-${a.id}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={20}
                    className="w-20"
                    value={appliances[a.id] ?? ""}
                    placeholder="0"
                    onChange={(e) =>
                      setAppliances({
                        ...appliances,
                        [a.id]: Math.max(0, Math.min(20, Math.floor(Number(e.target.value)))),
                      })
                    }
                  />
                </div>
              ))}
            </fieldset>
            <Field
              id="custom-load"
              label="Or enter the total load in watts"
              type="number"
              inputMode="numeric"
              min={1}
              max={LIMITS.loadW[1]}
              value={customW}
              onChange={(e) => setCustomW(e.target.value)}
              hint="Replaces the list above when filled in."
            />
            <p className="tabular text-sm font-semibold" aria-live="polite">
              Total load: {numberIn(customW, "loadW") ?? total} W
            </p>
          </div>
        )}

        {step === "hours" && (
          <Slider
            id="hours"
            label="Backup hours"
            value={hours}
            min={LIMITS.hours[0]}
            max={LIMITS.hours[1]}
            display={`${hours} h`}
            onChange={setHours}
          />
        )}

        {step === "pack" && (
          <div className="space-y-4">
            <fieldset className="grid grid-cols-2 gap-2">
              <legend className="sr-only">Enter voltage as</legend>
              <Choice
                name="voltMode"
                value="v"
                checked={voltMode === "v"}
                onChange={() => {
                  setVoltMode("v");
                  setVolts("");
                }}
              >
                Voltage
              </Choice>
              <Choice
                name="voltMode"
                value="s"
                checked={voltMode === "s"}
                onChange={() => {
                  setVoltMode("s");
                  setVolts("");
                }}
              >
                Cell count (S)
              </Choice>
            </fieldset>
            <Field
              id="volts"
              label={voltMode === "v" ? "Voltage (V)" : "Cells in series (S)"}
              type="number"
              inputMode="decimal"
              value={volts}
              onChange={(e) => setVolts(e.target.value)}
            />
            <Field
              id="capacity"
              label="Capacity (Ah)"
              type="number"
              inputMode="decimal"
              value={ah}
              onChange={(e) => setAh(e.target.value)}
            />
          </div>
        )}

        {step === "chemistry" && (
          <fieldset className="grid gap-2">
            <legend className="sr-only">Preferred chemistry</legend>
            {[
              ["LFP", "Longest life (LFP)"],
              ["NMC", "Lightest (NMC)"],
              ["ANY", "No preference"],
            ].map(([value, label]) => (
              <Choice
                key={value}
                name="chemistry"
                value={value!}
                checked={chem === value}
                onChange={setChem}
              >
                {label}
              </Choice>
            ))}
          </fieldset>
        )}

        {step === "budget" && (
          <div className="space-y-4">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={noLimit}
                onChange={(e) => setNoLimit(e.target.checked)}
                className="accent-primary-600"
              />
              No limit
            </label>
            {!noLimit && (
              <Slider
                id="budget"
                label="Maximum price"
                value={budget}
                min={5_000}
                max={250_000}
                step={5_000}
                display={formatINR(budget)}
                onChange={setBudget}
              />
            )}
          </div>
        )}

        <div className="flex justify-between gap-3 border-t border-border pt-4">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setIndex(index - 1)}
            disabled={index === 0 || pending}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back
          </Button>
          <Button type="submit" disabled={!answered[step]} loading={pending}>
            {index === steps.length - 1 ? "Show my matches" : "Next"}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </form>
    </Card>
  );
}
