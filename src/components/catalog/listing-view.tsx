import Link from "next/link";
import { SearchX, X } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/catalog/product-card";
import { FilterPanel } from "@/components/catalog/filter-panel";
import { FilterDrawer } from "@/components/catalog/filter-drawer";
import { SortSelect } from "@/components/catalog/sort-select";
import { CATEGORY_NAV } from "@/lib/catalog/taxonomy";
import {
  APPLICATION_META,
  CELL_FORMAT_LABEL,
  CHEMISTRY_LABEL,
  type ApplicationKey,
} from "@/lib/catalog/taxonomy";
import { filtersToParams, PARAM } from "@/lib/catalog/filters";
import { removeFromQuery } from "@/lib/catalog/search-query";
import type { ListingResult } from "@/server/catalog/queries";

type Props = {
  basePath: string;
  listing: ListingResult;
  categoryNames: Record<string, string>;
  hide?: { category?: boolean; application?: boolean };
  wishlistIds: Set<string>;
  signedIn: boolean;
  /** Raw URL params, kept when building "load more" / chip-removal links. */
  rawParams: Record<string, string | string[] | undefined>;
};

function href(basePath: string, sp: URLSearchParams) {
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

function chipLabel(key: string, value: string, categoryNames: Record<string, string>) {
  switch (key) {
    case PARAM.category:
      return categoryNames[value] ?? value;
    case PARAM.application:
      return APPLICATION_META[value as ApplicationKey]?.label ?? value;
    case PARAM.chemistry:
      return CHEMISTRY_LABEL[value] ?? value;
    case PARAM.voltage:
      return `${value} V`;
    case PARAM.cellFormat:
      return CELL_FORMAT_LABEL[value] ?? value;
    case PARAM.capacityMin:
      return `≥ ${value} Ah`;
    case PARAM.capacityMax:
      return `≤ ${value} Ah`;
    case PARAM.energyMin:
      return `≥ ${value} Wh`;
    case PARAM.energyMax:
      return `≤ ${value} Wh`;
    case PARAM.dischargeMin:
      return `≥ ${value} A`;
    case PARAM.dischargeMax:
      return `≤ ${value} A`;
    case PARAM.priceMin:
      return `≥ ₹${Number(value).toLocaleString("en-IN")}`;
    case PARAM.priceMax:
      return `≤ ₹${Number(value).toLocaleString("en-IN")}`;
    case PARAM.cycleMin:
      return `${Number(value).toLocaleString("en-IN")}+ cycles`;
    case PARAM.warrantyMinYears:
      return `${value}+ yr warranty`;
    case PARAM.bms:
      return "BMS included";
    case PARAM.smartBms:
      return "Smart BMS";
    case PARAM.inStock:
      return "In stock";
    default:
      return value;
  }
}

/** The shared body of /shop, /shop/[category], /applications/[application] and /search. */
export function ListingView({
  basePath,
  listing,
  categoryNames,
  hide = {},
  wishlistIds,
  signedIn,
  rawParams,
}: Props) {
  const { items, total, facets, urlFilters, parsed, q, sort, hasMore, page } = listing;

  const carry: Record<string, string> = {};
  if (q) carry.q = q;
  const sortParam = Array.isArray(rawParams.sort) ? rawParams.sort[0] : rawParams.sort;
  if (sortParam) carry.sort = sortParam;

  // Chips for filters that come from the URL, each removable.
  const urlParams = filtersToParams(urlFilters);
  const chips: { key: string; label: string; remove: string }[] = [];
  for (const [k, v] of urlParams.entries()) {
    const rest = new URLSearchParams(carry);
    let removed = false;
    for (const [k2, v2] of urlParams.entries()) {
      if (!removed && k2 === k && v2 === v) {
        removed = true;
        continue;
      }
      rest.append(k2, v2);
    }
    chips.push({
      key: `${k}=${v}`,
      label: chipLabel(k, v, categoryNames),
      remove: href(basePath, rest),
    });
  }
  // Chips for spec tokens parsed out of the search text (AC: "48v 30ah lfp" shows as selected chips).
  for (const c of parsed.chips) {
    const rest = new URLSearchParams(urlParams);
    const nextQ = removeFromQuery(q, c.raw);
    if (nextQ) rest.set("q", nextQ);
    if (sortParam) rest.set("sort", sortParam);
    chips.push({ key: `q:${c.raw}`, label: c.label, remove: href(basePath, rest) });
  }

  const loadMore = new URLSearchParams();
  for (const [k, v] of Object.entries(rawParams)) {
    if (k === "page" || v === undefined) continue;
    for (const x of Array.isArray(v) ? v : [v]) loadMore.append(k, x);
  }
  loadMore.set("page", String(page + 1));
  const returnTo = href(basePath, new URLSearchParams(Object.entries(carry)));

  const panel = (
    <FilterPanel
      facets={facets}
      filters={urlFilters}
      carry={carry}
      categoryNames={categoryNames}
      hide={hide}
      activeCount={chips.length}
    />
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[17rem_1fr]">
      <aside aria-label="Filters" className="lg:sticky lg:top-20 lg:self-start">
        <FilterDrawer activeCount={chips.length}>{panel}</FilterDrawer>
      </aside>

      <section aria-label="Results" className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-neutral-500" aria-live="polite" data-testid="result-count">
            <span className="font-semibold text-neutral-900">{total}</span> product
            {total === 1 ? "" : "s"}
          </p>
          <SortSelect value={sort} />
        </div>

        {chips.length > 0 && (
          <ul
            className="mb-4 flex flex-wrap gap-2"
            aria-label="Selected filters"
            data-testid="filter-chips"
          >
            {chips.map((c) => (
              <li key={c.key}>
                <Link
                  href={c.remove}
                  scroll={false}
                  className="hover:bg-primary-100/70 inline-flex items-center gap-1 rounded-full bg-primary-100 px-3 py-1 text-xs font-semibold text-primary-700"
                  aria-label={`Remove filter ${c.label}`}
                >
                  {c.label}
                  <X className="h-3 w-3" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}

        {items.length === 0 ? (
          <EmptyState
            icon={<SearchX className="h-7 w-7" aria-hidden />}
            title={q ? `No results for “${q}”` : "No products match these filters"}
            description={
              q
                ? "Check the spelling, try fewer words, or browse a category below."
                : "Try removing a filter to see more products."
            }
            action={
              <div className="flex flex-col items-center gap-3">
                {chips.length > 0 && (
                  <Button asChild variant="outline" size="sm">
                    <Link href={href(basePath, new URLSearchParams(q ? { q } : {}))}>
                      Clear all filters
                    </Link>
                  </Button>
                )}
                <Link
                  href="/battery-finder"
                  className="text-sm font-semibold text-primary-600 underline"
                >
                  Not sure what you need? Try the Battery Finder
                </Link>
                <ul className="flex flex-wrap justify-center gap-2" aria-label="Popular categories">
                  {CATEGORY_NAV.map((c) => (
                    <li key={c.slug}>
                      <Link
                        href={`/shop/${c.slug}`}
                        className="rounded-full bg-primary-100 px-3 py-1 text-xs font-semibold text-primary-700"
                      >
                        {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="text-sm text-neutral-500">
                  Not sure what you need?{" "}
                  <Link href="/contact" className="font-medium text-primary-600 underline">
                    Ask our team
                  </Link>
                </p>
              </div>
            }
          />
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((p) => (
                <li key={p.id}>
                  <ProductCard
                    product={p}
                    wishlisted={wishlistIds.has(p.id)}
                    signedIn={signedIn}
                    returnTo={returnTo}
                  />
                </li>
              ))}
            </ul>
            <p className="mt-6 text-center text-xs text-neutral-500">
              Showing {items.length} of {total}
            </p>
            {hasMore && (
              <div className="mt-3 flex justify-center">
                <Button asChild variant="outline">
                  <Link href={`${basePath}?${loadMore}`} scroll={false}>
                    Load more
                  </Link>
                </Button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
