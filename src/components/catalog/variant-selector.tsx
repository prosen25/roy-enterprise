import Link from "next/link";
import { cn } from "@/lib/utils";
import type { CatalogProduct } from "@/lib/catalog/types";
import { differingAttrs, sortVariants, variantLabel } from "@/lib/catalog/variants";

/** Links to sibling products in the same variantGroup, labelled by the attributes that differ. */
export function VariantSelector({
  current,
  variants,
}: {
  current: CatalogProduct;
  variants: CatalogProduct[];
}) {
  const attrs = differingAttrs(variants);
  if (attrs.length === 0) return null;
  return (
    <div>
      <p className="mb-2 text-sm font-medium">
        Options: <span className="text-neutral-500">{attrs.join(" / ")}</span>
      </p>
      <ul
        className="flex flex-wrap gap-2"
        aria-label="Product variants"
        data-testid="variant-selector"
      >
        {sortVariants(variants).map((v) => {
          const active = v.id === current.id;
          return (
            <li key={v.id}>
              <Link
                href={`/product/${v.slug}`}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "inline-flex min-h-10 items-center rounded-md border px-3 text-sm font-medium",
                  active
                    ? "border-primary-600 bg-primary-100 text-primary-700"
                    : "border-border bg-white hover:border-primary-600",
                  v.stock <= 0 &&
                    !active &&
                    "decoration-neutral-500/50 text-neutral-500 line-through",
                )}
              >
                {variantLabel(v, attrs)}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
