import type { Metadata } from "next";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ListingPage } from "@/components/catalog/listing-page";

export const metadata: Metadata = { title: "Search", robots: { index: false, follow: true } };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim() ?? "";
  return (
    <ListingPage
      basePath="/search"
      scope={{}}
      searchParams={sp}
      logSearch
      title={q ? `Results for “${q}”` : "Search products"}
      description={q ? undefined : "Try a spec search such as “48v 30ah lfp”, or a name or SKU."}
      crumbs={[{ label: "Home", href: "/" }, { label: "Search" }]}
      headerExtra={
        <form action="/search" role="search" className="flex max-w-xl gap-2">
          <label htmlFor="search-page-q" className="sr-only">
            Search products
          </label>
          <input
            id="search-page-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="e.g. 48v 30ah lfp"
            className="h-10 flex-1 rounded-md border border-border bg-white px-3 text-sm"
          />
          <Button type="submit">
            <Search className="h-4 w-4" aria-hidden /> Search
          </Button>
        </form>
      }
    />
  );
}
