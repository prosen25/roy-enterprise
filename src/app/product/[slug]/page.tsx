import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Download, FileText, TriangleAlert } from "lucide-react";
import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import { PriceBlock } from "@/components/catalog/price-block";
import { ProductSpecChips } from "@/components/catalog/spec-chips";
import { RatingStars } from "@/components/catalog/rating-stars";
import { StockStatus } from "@/components/catalog/stock-status";
import { ProductGallery } from "@/components/catalog/product-gallery";
import { VariantSelector } from "@/components/catalog/variant-selector";
import { PinCodeChecker } from "@/components/catalog/pin-code-checker";
import { NotifyMeButton } from "@/components/catalog/notify-me-button";
import { WishlistButton } from "@/components/catalog/wishlist-button";
import { CompareCheckbox } from "@/components/catalog/compare-checkbox";
import { ProductTabs } from "@/components/catalog/product-tabs";
import { ReviewsSection } from "@/components/catalog/reviews-section";
import { Markdown } from "@/components/catalog/markdown";
import { RecentlyViewed, TrackView } from "@/components/catalog/recently-viewed";
import { ReviewForm } from "@/components/catalog/review-form";
import { AddToCartPanel } from "@/components/cart/add-to-cart";
import { CompatSection } from "@/components/guided/compat-section";
import { features } from "@/lib/features";
import { productKind } from "@/lib/battery-math";
import { reviewEligibility } from "@/server/reviews";
import { buildCompareRows } from "@/lib/catalog/compare";
import { stockState } from "@/lib/catalog/types";
import {
  getProductDetail,
  getStockAlertProductIds,
  getWishlistProductIds,
  type ReviewSort,
} from "@/server/catalog/queries";

type Params = Promise<{ slug: string }>;
type SP = Promise<Record<string, string | string[] | undefined>>;

const parseReviewSort = (v: string | string[] | undefined): ReviewSort => {
  const s = Array.isArray(v) ? v[0] : v;
  return s === "highest" || s === "lowest" ? s : "newest";
};

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const d = await getProductDetail(slug, "newest");
  if (!d) return {};
  const p = d.product;
  return {
    title: p.name,
    description: p.shortDescription,
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: { title: p.name, description: p.shortDescription, images: p.images.slice(0, 1) },
  };
}

const FAQ: [string, string][] = [
  [
    "What is included in the price?",
    "Prices include GST. Shipping is free on orders of ₹5,000 and above; otherwise a flat fee applies at checkout.",
  ],
  [
    "Can I buy in bulk?",
    "Yes. Quantity discounts apply automatically, and businesses can ask for a custom quote.",
  ],
  [
    "How is the warranty claimed?",
    "Keep your invoice. Serial-numbered products are registered to your account so claims are quick.",
  ],
  [
    "Can lithium batteries be shipped everywhere?",
    "Some remote PIN codes restrict lithium batteries. Use the delivery check above to confirm.",
  ],
];

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SP;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const reviewSort = parseReviewSort(sp.rsort);
  const detail = await getProductDetail(slug, reviewSort);
  if (!detail) notFound();
  const { product: p, tiers, variants, reviews, breakdown, documents, description } = detail;

  const session = await auth();
  const userId = session?.user?.id;
  const [wishlist, alerts] = await Promise.all([
    getWishlistProductIds(userId),
    getStockAlertProductIds(userId),
  ]);
  const out = stockState(p) === "out";
  const canReview =
    features.cart &&
    session?.user?.role === "CUSTOMER" &&
    (await reviewEligibility(session.user.id, p.id)) === "can-review";
  const returnTo = `/product/${p.slug}`;
  // "Customise this pack" opens the Builder at the closest configuration (FR-CAT-05).
  const customise =
    features.packBuilder && productKind(p) === "pack" && p.capacityAh !== null
      ? `/pack-builder?${new URLSearchParams({
          v: String(p.nominalVoltage),
          ah: String(p.capacityAh),
          a: String(p.contDischargeA ?? 0),
          chem: p.chemistry === "LFP" ? "LFP" : "NMC",
        })}`
      : null;

  const specRows = buildCompareRows([p]).filter(
    (r) => !["Price (incl. GST)", "MRP", "Rating", "Availability"].includes(r.label),
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    sku: p.sku,
    description: p.shortDescription,
    image: p.images,
    category: p.categoryName,
    brand: { "@type": "Brand", name: "Roy Enterprise" },
    ...(p.priceOnRequest
      ? {}
      : {
          offers: {
            "@type": "Offer",
            priceCurrency: "INR",
            price: p.price,
            availability: out ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
          },
        }),
    ...(p.ratingCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: p.ratingAvg,
            reviewCount: p.ratingCount,
          },
        }
      : {}),
  };

  return (
    <div className="container py-8">
      <script
        type="application/ld+json"
        // Escape "<" so product text can never close the script element.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <TrackView slug={p.slug} name={p.name} image={p.images[0] ?? null} />

      <nav aria-label="Breadcrumb" className="mb-4">
        <ol className="flex flex-wrap items-center gap-1 text-xs text-neutral-500">
          <li>
            <Link href="/" className="hover:underline">
              Home
            </Link>
          </li>
          <li className="flex items-center gap-1">
            <ChevronRight className="h-3 w-3" aria-hidden />
            <Link href="/shop" className="hover:underline">
              Shop
            </Link>
          </li>
          <li className="flex items-center gap-1">
            <ChevronRight className="h-3 w-3" aria-hidden />
            <Link href={`/shop/${p.categorySlug}`} className="hover:underline">
              {p.categoryName}
            </Link>
          </li>
          <li className="flex items-center gap-1">
            <ChevronRight className="h-3 w-3" aria-hidden />
            <span aria-current="page" className="max-w-[16rem] truncate">
              {p.name}
            </span>
          </li>
        </ol>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        <ProductGallery images={p.images} name={p.name} />

        <div className="space-y-5">
          <header className="space-y-2">
            <h1 className="text-2xl md:text-3xl">{p.name}</h1>
            <p className="text-xs text-neutral-500">SKU {p.sku}</p>
            <a href="#product-tabs" className="inline-block">
              <RatingStars value={p.ratingAvg} count={p.ratingCount} className="text-sm" />
            </a>
            <ProductSpecChips product={p} max={3} />
            <p className="text-sm">{p.shortDescription}</p>
          </header>

          <PriceBlock
            price={p.price}
            mrp={p.mrp}
            priceOnRequest={p.priceOnRequest}
            tiers={p.priceOnRequest ? undefined : tiers}
            size="lg"
            showGstNote
            showTierTable
          />

          <StockStatus product={p} />

          <VariantSelector current={p} variants={variants} />

          {!p.priceOnRequest && (
            <AddToCartPanel
              key={p.id}
              productId={p.id}
              name={p.name}
              stock={p.stock}
              price={p.price}
            />
          )}

          <div className="flex flex-wrap items-center gap-3">
            {out && !p.priceOnRequest && (
              <NotifyMeButton
                productId={p.id}
                alreadySet={alerts.has(p.id)}
                signedIn={!!userId}
                returnTo={returnTo}
              />
            )}
            {customise && (
              <Button asChild variant="outline">
                <Link href={customise}>Customise this pack</Link>
              </Button>
            )}
            {p.priceOnRequest && (
              <Button asChild>
                <Link href="/contact">Contact us for a quote</Link>
              </Button>
            )}
            <WishlistButton
              productId={p.id}
              name={p.name}
              initial={wishlist.has(p.id)}
              signedIn={!!userId}
              returnTo={returnTo}
            />
            <CompareCheckbox slug={p.slug} name={p.name} image={p.images[0] ?? null} />
          </div>

          <div className="rounded-lg border border-border bg-white p-4">
            <PinCodeChecker productId={p.id} />
          </div>

          {p.isHazmat && (
            <aside
              className="flex gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
              aria-label="Safety notice"
            >
              <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <p>
                <strong>Lithium battery.</strong> Shipped as dangerous goods (UN 3480/3481). Use
                only the matching charger, keep away from heat and water, and never use a damaged
                battery. Some PIN codes cannot receive lithium batteries.
              </p>
            </aside>
          )}
        </div>
      </div>

      <section id="product-tabs" className="mt-10 scroll-mt-24">
        <ProductTabs
          defaultTab={sp.rsort ? "reviews" : undefined}
          tabs={[
            { id: "overview", label: "Overview", content: <Markdown source={description} /> },
            {
              id: "specs",
              label: "Specifications",
              content: (
                <table className="w-full max-w-2xl text-sm">
                  <caption className="sr-only">Specifications</caption>
                  <tbody>
                    {specRows.map((r) => (
                      <tr key={r.label} className="border-b border-border">
                        <th
                          scope="row"
                          className="w-1/2 py-2 pr-4 text-left font-medium text-neutral-500"
                        >
                          {r.label}
                        </th>
                        <td className="tabular py-2">{r.values[0]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ),
            },
            {
              id: "downloads",
              label: "Downloads",
              content:
                documents.length === 0 ? (
                  <p className="text-sm text-neutral-500">No documents for this product.</p>
                ) : (
                  <ul className="space-y-2">
                    {documents.map((d) => (
                      <li key={d.path}>
                        <a
                          href={d.path}
                          target="_blank"
                          rel="noopener"
                          className="inline-flex items-center gap-2 text-sm font-medium text-primary-600 hover:underline"
                        >
                          <FileText className="h-4 w-4" aria-hidden /> {d.label}
                          <Download className="h-3.5 w-3.5" aria-hidden />
                        </a>
                      </li>
                    ))}
                  </ul>
                ),
            },
            {
              id: "qa",
              label: "Q&A",
              content: (
                <dl className="max-w-2xl space-y-4 text-sm">
                  {FAQ.map(([q, a]) => (
                    <div key={q}>
                      <dt className="font-semibold">{q}</dt>
                      <dd className="mt-1 text-neutral-900">{a}</dd>
                    </div>
                  ))}
                </dl>
              ),
            },
            {
              id: "reviews",
              label: `Reviews (${p.ratingCount})`,
              content: (
                <div className="space-y-6">
                  {canReview && <ReviewForm productId={p.id} />}
                  <ReviewsSection
                    slug={p.slug}
                    avg={p.ratingAvg}
                    count={p.ratingCount}
                    breakdown={breakdown}
                    reviews={reviews}
                    sort={reviewSort}
                  />
                </div>
              ),
            },
          ]}
        />
      </section>

      <CompatSection product={p} showCart={features.cart} />

      <RecentlyViewed excludeSlug={p.slug} className="mt-12" />
    </div>
  );
}
