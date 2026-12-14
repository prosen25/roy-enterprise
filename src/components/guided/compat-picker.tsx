"use client";

import { useState } from "react";
import { Label } from "@/components/ui/input";
import { CompatVerdict } from "@/components/guided/compat-verdict";
import type { CompatResult } from "@/lib/battery-math";

export type PickerOption = { id: string; name: string; result: CompatResult };

/** "Check with your battery" (SPEC §6.4). Verdicts are worked out on the server. */
export function CompatPicker({ options }: { options: PickerOption[] }) {
  const [id, setId] = useState("");
  const chosen = options.find((o) => o.id === id);
  return (
    <div className="space-y-2 rounded-lg border border-border bg-white p-4">
      <Label htmlFor="compat-battery">Check with your battery</Label>
      <select
        id="compat-battery"
        className="h-10 w-full rounded-md border border-border bg-white px-3 text-sm"
        value={id}
        onChange={(e) => setId(e.target.value)}
      >
        <option value="">Choose a battery…</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
      <div aria-live="polite" data-testid="compat-result">
        {chosen && <CompatVerdict result={chosen.result} />}
      </div>
    </div>
  );
}
