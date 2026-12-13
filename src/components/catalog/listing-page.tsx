import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { auth } from "@/auth";
import { ListingView } from "@/components/catalog/listing-view";
import {
  getCategories,
  getListing,
  getWishlistProductIds,
  logZeroResults,
  type ListingParams,
  type ListingScope,
} from "@/server/catalog/queries";

export type Crumb = { label: string; href?: string };

/** Loads the listing for a route and renders header + filters + grid. Shared by all listing routes. */
export async function ListingPage({
  basePath,
  scope,
  searchParams,
  title,
  description,
  crumbs,
  hide,
  headerExtra,
  logSearch,
}: {
  basePath: string;
  scope: ListingScope;
  searchParams: ListingParams;
  title: string;
  description?: string;
  crumbs: Crumb[];
  hide?: { category?: boolean; application?: boolean };
  headerExtra?: React.ReactNode;
  logSearch?: boolean;
}) {
  const [session, listing, categories] = await Promise.all([
    auth(),
    getListing(scope, searchParams),
    getCategories(),
  ]);
  const userId = session?.user?.id;
  const wishlistIds = await getWishlistProductIds(userId);
  if (logSearch && listing.q && listing.total === 0) await logZeroResults(listing.q);

  return (
    <div className="container py-8">
      <nav aria-label="Breadcrumb" className="mb-3">
        <ol className="flex flex-wrap items-center gap-1 text-xs text-neutral-500">
          {crumbs.map((c, i) => (
            <li key={c.label} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="h-3 w-3" aria-hidden />}
              {c.href ? (
                <Link href={c.href} className="hover:text-primary-600 hover:underline">
                  {c.label}
                </Link>
              ) : (
                <span aria-current="page">{c.label}</span>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <header className="mb-6 space-y-2">
        <h1 className="text-3xl">{title}</h1>
        {description && <p className="max-w-prose text-neutral-900">{description}</p>}
        {headerExtra}
      </header>
      <ListingView
        basePath={basePath}
        listing={listing}
        categoryNames={Object.fromEntries(categories.map((c) => [c.slug, c.name]))}
        hide={hide}
        wishlistIds={wishlistIds}
        signedIn={!!userId}
        rawParams={searchParams}
      />
    </div>
  );
}
