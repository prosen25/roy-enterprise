import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListingPage } from "@/components/catalog/listing-page";
import { APPLICATION_META, applicationFromSlug } from "@/lib/catalog/taxonomy";

type Params = Promise<{ application: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const key = applicationFromSlug((await params).application);
  if (!key) return {};
  const m = APPLICATION_META[key];
  return {
    title: `Batteries for ${m.label}`,
    description: m.blurb,
    alternates: { canonical: `/applications/${m.slug}` },
  };
}

export default async function ApplicationPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const key = applicationFromSlug((await params).application);
  if (!key) notFound();
  const m = APPLICATION_META[key];
  return (
    <ListingPage
      basePath={`/applications/${m.slug}`}
      scope={{ application: key }}
      searchParams={await searchParams}
      title={`Batteries for ${m.label}`}
      description={m.blurb}
      hide={{ application: true }}
      crumbs={[{ label: "Home", href: "/" }, { label: "Shop", href: "/shop" }, { label: m.label }]}
    />
  );
}
