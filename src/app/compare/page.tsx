import type { Metadata } from "next";
import Link from "next/link";
import { GitCompareArrows, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ProductImage } from "@/components/catalog/product-image";
import { PriceBlock } from "@/components/catalog/price-block";
import { buildCompareRows, MAX_COMPARE } from "@/lib/catalog/compare";
import { getProductsBySlugs } from "@/server/catalog/queries";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Compare products",
  robots: { index: false, follow: true },
};

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const slugs = (Array.isArray(sp.p) ? sp.p : sp.p ? [sp.p] : []).slice(0, MAX_COMPARE);
  const products = await getProductsBySlugs(slugs);

  if (products.length === 0) {
    return (
      <div className="container py-10">
        <h1 className="mb-6 text-3xl">Compare products</h1>
        <EmptyState
          icon={<GitCompareArrows className="h-7 w-7" aria-hidden />}
          title="Nothing to compare yet"
          description="Tick “Compare” on up to four products, then open the compare tray."
          action={
            <Button asChild>
              <Link href="/shop">Browse products</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const rows = buildCompareRows(products);
  const without = (slug: string) =>
    products
      .filter((p) => p.slug !== slug)
      .map((p) => `p=${encodeURIComponent(p.slug)}`)
      .join("&");

  return (
    <div className="container py-8">
      <h1 className="mb-2 text-3xl">Compare products</h1>
      <p className="mb-6 text-sm text-neutral-500">
        Rows where the products differ are highlighted. Rows that are empty for every product are
        hidden.
      </p>
      <div className="overflow-x-auto rounded-lg border border-border bg-white shadow-card">
        <table className="w-full min-w-[40rem] border-collapse text-sm" data-testid="compare-table">
          <caption className="sr-only">Product comparison</caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="w-44 bg-neutral-50 p-3 text-left align-bottom text-xs font-medium text-neutral-500"
              >
                Product
              </th>
              {products.map((p) => (
                <th
                  key={p.id}
                  scope="col"
                  className="min-w-48 border-l border-border p-3 text-left align-top"
                >
                  <div className="relative">
                    {products.length > 1 && (
                      <Link
                        href={`/compare?${without(p.slug)}`}
                        aria-label={`Remove ${p.name} from comparison`}
                        className="absolute right-0 top-0 z-10 rounded-full bg-white p-1 text-neutral-500 shadow hover:bg-primary-100"
                      >
                        <X className="h-4 w-4" aria-hidden />
                      </Link>
                    )}
                    <ProductImage
                      src={p.images[0]}
                      alt=""
                      className="mb-2 h-28 w-28 rounded-md"
                      sizes="112px"
                    />
                    <Link
                      href={`/product/${p.slug}`}
                      className="font-semibold text-neutral-900 hover:text-primary-600"
                    >
                      {p.name}
                    </Link>
                    <PriceBlock
                      price={p.price}
                      mrp={p.mrp}
                      priceOnRequest={p.priceOnRequest}
                      size="sm"
                      className="mt-1"
                    />
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.label}
                data-differs={r.differs}
                className={cn("border-t border-border", r.differs && "bg-primary-100/60")}
              >
                <th scope="row" className="p-3 text-left font-medium text-neutral-500">
                  {r.label}
                  {r.differs && <span className="sr-only"> (differs)</span>}
                </th>
                {r.values.map((v, i) => (
                  <td
                    key={i}
                    className={cn(
                      "tabular border-l border-border p-3",
                      r.differs && "font-semibold text-primary-700",
                    )}
                  >
                    {v || "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
