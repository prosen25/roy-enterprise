"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";

/** One filter panel: collapsible behind a button on mobile, always visible from `lg`. */
export function FilterDrawer({
  activeCount,
  children,
}: {
  activeCount: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="filters-body"
        className="flex w-full items-center justify-between rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-semibold lg:hidden"
      >
        <span className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filters
          {activeCount > 0 && (
            <span className="tabular text-xs text-neutral-500">({activeCount})</span>
          )}
        </span>
        <span className="text-xs text-primary-600">{open ? "Hide" : "Show"}</span>
      </button>
      <div
        id="filters-body"
        className={`${open ? "mt-3 block" : "hidden"} rounded-lg border border-border bg-white p-3 lg:block lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:border-0 lg:bg-transparent lg:p-0 lg:pr-2`}
      >
        {children}
      </div>
    </div>
  );
}
