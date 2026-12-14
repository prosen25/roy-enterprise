import Link from "next/link";
import { BatteryCharging, ShieldCheck, Recycle } from "lucide-react";
import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BatteryLevel } from "@/components/ui/battery-level";
import { ProductCard } from "@/components/catalog/product-card";
import { RecentlyViewed } from "@/components/catalog/recently-viewed";
import { APPLICATIONS, APPLICATION_META } from "@/lib/catalog/taxonomy";
import { navCategories } from "@/server/catalog/nav";
import { sortProducts } from "@/lib/catalog/filters";
import { getWishlistProductIds, loadCatalog } from "@/server/catalog/queries";

export default async function HomePage() {
  const session = await auth();
  const [catalog, wishlistIds] = await Promise.all([
    loadCatalog(),
    getWishlistProductIds(session?.user?.id),
  ]);
  const categories = await navCategories();
  const featured = sortProducts(
    catalog.filter((p) => p.isFeatured && p.stock > 0),
    "rating",
  ).slice(0, 4);

  return (
    <>
      <section className="bg-primary-100">
        <div className="container grid gap-8 py-14 md:grid-cols-2 md:items-center">
          <div className="space-y-5">
            <h1 className="text-4xl md:text-5xl">
              Power that&apos;s built to last — and to be recycled.
            </h1>
            <p className="max-w-prose text-lg text-neutral-900">
              Lithium batteries, chargers and BMS for EVs, solar and home backup. Search by spec,
              compare packs and check delivery to your PIN code.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/shop">Shop all products</Link>
              </Button>
              <Button asChild size="lg" variant="secondary" className="bg-white">
                <Link href="/battery-finder">Find your battery</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/login">Try a demo account</Link>
              </Button>
            </div>
          </div>
          <div className="flex justify-center">
            <BatteryLevel value={80} className="scale-[3]" label="Illustrative battery level 80%" />
          </div>
        </div>
      </section>

      <section className="container py-12" aria-labelledby="home-categories">
        <h2 id="home-categories" className="mb-4 text-2xl">
          Shop by category
        </h2>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {categories.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/shop/${c.slug}`}
                className="flex h-full items-center rounded-lg border border-border bg-white p-4 text-sm font-semibold shadow-card hover:border-primary-600 hover:text-primary-600"
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm font-medium text-neutral-500">Shop by application</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {APPLICATIONS.map((a) => (
            <li key={a}>
              <Link
                href={`/applications/${APPLICATION_META[a].slug}`}
                className="hover:bg-primary-100/70 rounded-full bg-primary-100 px-3 py-1.5 text-xs font-semibold text-primary-700"
              >
                {APPLICATION_META[a].label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {featured.length > 0 && (
        <section className="container pb-12" aria-labelledby="home-featured">
          <div className="mb-4 flex items-end justify-between">
            <h2 id="home-featured" className="text-2xl">
              Featured products
            </h2>
            <Link href="/shop" className="text-sm font-semibold text-primary-600 underline">
              View all
            </Link>
          </div>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((p) => (
              <li key={p.id}>
                <ProductCard
                  product={p}
                  wishlisted={wishlistIds.has(p.id)}
                  signedIn={!!session?.user}
                  returnTo="/"
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      <RecentlyViewed className="container pb-12" />

      <section className="container pb-12">
        <ul className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: BatteryCharging,
              title: "Right battery, first time",
              text: "Filter by voltage, capacity and chemistry, then compare up to four products side by side.",
            },
            {
              icon: ShieldCheck,
              title: "Certified and warrantied",
              text: "BIS, UN 38.3 and IEC 62133 tested packs.",
            },
            {
              icon: Recycle,
              title: "Take-back programme",
              text: "Recycle old batteries and earn Green Credits.",
            },
          ].map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Card className="h-full">
                <CardHeader>
                  <Icon className="h-6 w-6 text-primary-600" aria-hidden />
                  <CardTitle>{title}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-neutral-900">{text}</CardContent>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
