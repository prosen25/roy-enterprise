"use client";

import { useId } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SORT_OPTIONS, type SortKey } from "@/lib/catalog/taxonomy";

export function SortSelect({
  value,
  showRelevance = true,
}: {
  value: SortKey;
  showRelevance?: boolean;
}) {
  const id = useId();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-sm text-neutral-500">
        Sort by
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => {
          const sp = new URLSearchParams(params.toString());
          sp.set("sort", e.target.value);
          sp.delete("page");
          router.push(`${pathname}?${sp}`, { scroll: false });
        }}
        className="h-9 rounded-md border border-border bg-white px-2 text-sm"
      >
        {SORT_OPTIONS.filter((o) => showRelevance || o.value !== "relevance").map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
