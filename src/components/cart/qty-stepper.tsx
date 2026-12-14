"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";

/** Quantity control capped by stock (BR-STK). A typed value is committed on blur or Enter. */
export function QtyStepper({
  value,
  max,
  label,
  disabled,
  noun = "quantity",
  onChange,
}: {
  value: number;
  max: number;
  label: string;
  disabled?: boolean;
  /** Names the − and + buttons. */
  noun?: string;
  onChange: (qty: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (n: number) => Math.max(1, Math.min(max, n));
  const commit = () => {
    if (draft === null) return;
    const n = Number(draft);
    setDraft(null);
    if (Number.isInteger(n) && n > 0 && clamp(n) !== value) onChange(clamp(n));
  };
  const button =
    "flex h-10 w-10 items-center justify-center hover:bg-primary-100 disabled:opacity-40";
  return (
    <div className="inline-flex items-center overflow-hidden rounded-md border border-border bg-white">
      <button
        type="button"
        className={button}
        aria-label={`Decrease ${noun}`}
        disabled={disabled || value <= 1}
        onClick={() => onChange(clamp(value - 1))}
      >
        <Minus className="h-4 w-4" aria-hidden />
      </button>
      <input
        aria-label={label}
        inputMode="numeric"
        className="tabular h-10 w-12 border-x border-border text-center text-sm"
        value={draft ?? value}
        disabled={disabled}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
        }}
      />
      <button
        type="button"
        className={button}
        aria-label={`Increase ${noun}`}
        disabled={disabled || value >= max}
        onClick={() => onChange(clamp(value + 1))}
      >
        <Plus className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
