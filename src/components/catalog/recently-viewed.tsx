"use client";

import { useEffect, useState } from "react";
import { recentStore } from "@/lib/catalog/browser-store";
import { fetchProductCards } from "@/server/actions/catalog";
import type { CatalogProduct } from "@/lib/catalog/types";
import { ProductCard } from "@/components/catalog/product-card";

/** Records the product being viewed (FR-CAT-07). Renders nothing. */
export function TrackView({
  slug,
  name,
  image,
}: {
  slug: string;
  name: string;
  image: string | null;
}) {
  useEffect(() => {
    recentStore.touch({ slug, name, image });
  }, [slug, name, image]);
  return null;
}

/** Last 8 viewed products, stored in the browser; cards are fetched fresh from the server. */
export function RecentlyViewed({
  excludeSlug,
  className,
}: {
  excludeSlug?: string;
  className?: string;
}) {
  const stored = recentStore.use();
  const slugs = stored.map((s) => s.slug).filter((s) => s !== excludeSlug);
  const key = slugs.join(",");
  const [cards, setCards] = useState<CatalogProduct[]>([]);

  useEffect(() => {
    let live = true;
    if (!key) {
      setCards([]);
      return;
    }
    fetchProductCards(key.split(",")).then((c) => live && setCards(c));
    return () => {
      live = false;
    };
  }, [key]);

  if (cards.length === 0) return null;
  return (
    <section aria-labelledby="recent-heading" className={className} data-testid="recently-viewed">
      <h2 id="recent-heading" className="mb-4 text-2xl">
        Recently viewed
      </h2>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {cards.slice(0, 8).map((p) => (
          <li key={p.id}>
            <ProductCard product={p} compact />
          </li>
        ))}
      </ul>
    </section>
  );
}
