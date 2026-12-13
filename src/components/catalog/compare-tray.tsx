"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { compareStore } from "@/lib/catalog/browser-store";
import { ProductImage } from "@/components/catalog/product-image";

/** Bottom bar holding up to 4 products to compare (FR-CAT-06). Hidden when empty and on /compare. */
export function CompareTray() {
  const items = compareStore.use();
  const pathname = usePathname();
  if (items.length === 0 || pathname.startsWith("/compare")) return null;
  const href = `/compare?${items.map((i) => `p=${encodeURIComponent(i.slug)}`).join("&")}`;
  return (
    <aside
      aria-label="Compare tray"
      data-testid="compare-tray"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white shadow-[0_-4px_16px_rgb(20_83_45/.1)]"
    >
      <div className="container flex flex-wrap items-center gap-3 py-3">
        <p className="text-sm font-semibold">
          Compare{" "}
          <span className="tabular">
            ({items.length}/{compareStore.max})
          </span>
        </p>
        <ul className="flex flex-1 items-center gap-2 overflow-x-auto">
          {items.map((i) => (
            <li
              key={i.slug}
              className="flex shrink-0 items-center gap-2 rounded-md border border-border bg-neutral-50 py-1 pl-1 pr-2"
            >
              <ProductImage src={i.image} alt="" className="h-8 w-8 rounded" sizes="32px" />
              <span className="max-w-[10rem] truncate text-xs">{i.name}</span>
              <button
                type="button"
                onClick={() => compareStore.remove(i.slug)}
                aria-label={`Remove ${i.name} from compare`}
                className="rounded p-0.5 text-neutral-500 hover:bg-primary-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => compareStore.clear()}
          className="text-xs text-neutral-500 underline"
        >
          Clear
        </button>
        <Button asChild size="sm" disabled={items.length < 2}>
          <Link href={href} aria-disabled={items.length < 2}>
            Compare now
          </Link>
        </Button>
      </div>
    </aside>
  );
}
