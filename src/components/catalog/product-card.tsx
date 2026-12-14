import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { CatalogProduct } from "@/lib/catalog/types";
import { ProductImage } from "@/components/catalog/product-image";
import { ProductSpecChips } from "@/components/catalog/spec-chips";
import { PriceBlock } from "@/components/catalog/price-block";
import { RatingStars } from "@/components/catalog/rating-stars";
import { StockBadge } from "@/components/catalog/stock-status";
import { WishlistButton } from "@/components/catalog/wishlist-button";
import { CompareCheckbox } from "@/components/catalog/compare-checkbox";
import { QuickAddButton } from "@/components/cart/add-to-cart";

/**
 * Listing card (FR-CAT-04): image, name, ≤3 spec chips, rating, price + MRP, badges,
 * compare checkbox, wishlist heart and quick add.
 */
export function ProductCard({
  product: p,
  wishlisted = false,
  signedIn = false,
  returnTo = "/shop",
  compact = false,
}: {
  product: CatalogProduct;
  wishlisted?: boolean;
  signedIn?: boolean;
  returnTo?: string;
  /** Compact cards (recently viewed) omit the wishlist and compare controls. */
  compact?: boolean;
}) {
  return (
    <article
      className="group relative flex h-full flex-col overflow-hidden rounded-lg border border-border bg-white shadow-card"
      data-testid="product-card"
    >
      <div className="relative">
        <ProductImage src={p.images[0]} alt="" />
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          {p.isNew && <Badge variant="accent">New</Badge>}
          <StockBadge product={p} />
        </div>
        {!compact && (
          <WishlistButton
            productId={p.id}
            name={p.name}
            initial={wishlisted}
            signedIn={signedIn}
            returnTo={returnTo}
            className="absolute right-2 top-2 z-10"
          />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-sans text-sm font-semibold leading-snug text-neutral-900">
          <Link
            href={`/product/${p.slug}`}
            className="after:absolute after:inset-0 after:z-0 hover:text-primary-600"
          >
            {p.name}
          </Link>
        </h3>
        <ProductSpecChips product={p} />
        <RatingStars value={p.ratingAvg} count={p.ratingCount} />
        <div className="mt-auto pt-1">
          <PriceBlock price={p.price} mrp={p.mrp} priceOnRequest={p.priceOnRequest} size="sm" />
        </div>
        {!compact && (
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
            <CompareCheckbox slug={p.slug} name={p.name} image={p.images[0] ?? null} />
            {p.stock > 0 && !p.priceOnRequest && <QuickAddButton productId={p.id} name={p.name} />}
          </div>
        )}
      </div>
    </article>
  );
}
