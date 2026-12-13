"use client";

import { toast } from "sonner";
import { compareStore } from "@/lib/catalog/browser-store";

export function CompareCheckbox({
  slug,
  name,
  image,
  className,
}: {
  slug: string;
  name: string;
  image: string | null;
  className?: string;
}) {
  const items = compareStore.use();
  const checked = items.some((i) => i.slug === slug);
  return (
    <label
      className={className ?? "flex cursor-pointer items-center gap-1.5 text-xs text-neutral-500"}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={() => {
          if (checked) compareStore.remove(slug);
          else if (!compareStore.add({ slug, name, image }))
            toast.error("You can compare up to 4 products.");
        }}
        className="h-4 w-4 rounded border-border accent-primary-600"
        aria-label={`Compare ${name}`}
      />
      Compare
    </label>
  );
}
