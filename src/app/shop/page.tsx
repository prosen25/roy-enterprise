import type { Metadata } from "next";
import { ListingPage } from "@/components/catalog/listing-page";

export const metadata: Metadata = {
  title: "Shop all lithium batteries",
  description: "Browse lithium cells, EV packs, energy storage, BMS, chargers and accessories.",
  alternates: { canonical: "/shop" },
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <ListingPage
      basePath="/shop"
      scope={{}}
      searchParams={await searchParams}
      title="All products"
      description="Lithium cells, battery packs, storage, chargers and everything to build or maintain them."
      crumbs={[{ label: "Home", href: "/" }, { label: "Shop" }]}
    />
  );
}
