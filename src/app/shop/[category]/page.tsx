import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListingPage } from "@/components/catalog/listing-page";
import { getCategories } from "@/server/catalog/queries";

type Params = Promise<{ category: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { category } = await params;
  const c = (await getCategories()).find((x) => x.slug === category);
  if (!c) return {};
  return {
    title: c.name,
    description: c.description,
    alternates: { canonical: `/shop/${c.slug}` },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { category } = await params;
  const c = (await getCategories()).find((x) => x.slug === category);
  if (!c) notFound();
  return (
    <ListingPage
      basePath={`/shop/${c.slug}`}
      scope={{ categorySlug: c.slug }}
      searchParams={await searchParams}
      title={c.name}
      description={c.description}
      hide={{ category: true }}
      crumbs={[{ label: "Home", href: "/" }, { label: "Shop", href: "/shop" }, { label: c.name }]}
    />
  );
}
