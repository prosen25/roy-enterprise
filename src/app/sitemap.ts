import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { APPLICATIONS, APPLICATION_META } from "@/lib/catalog/taxonomy";
import { features } from "@/lib/features";

export const dynamic = "force-dynamic"; // reads the catalogue from the database at request time

const base = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.AUTH_URL ?? "http://localhost:3000";

/** Sitemap of public catalogue pages (NFR-02). Prototype deployments are still noindex. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products] = await Promise.all([
    prisma.category.findMany({ where: { isActive: true }, select: { slug: true } }),
    prisma.product.findMany({
      where: { isActive: true, category: { isActive: true } },
      select: { slug: true, updatedAt: true },
    }),
  ]);
  return [
    { url: `${base}/` },
    { url: `${base}/shop` },
    { url: `${base}/battery-finder` },
    { url: `${base}/calculators` },
    ...(features.packBuilder ? [{ url: `${base}/pack-builder` }] : []),
    ...categories.map((c) => ({ url: `${base}/shop/${c.slug}` })),
    ...APPLICATIONS.map((a) => ({ url: `${base}/applications/${APPLICATION_META[a].slug}` })),
    ...products.map((p) => ({ url: `${base}/product/${p.slug}`, lastModified: p.updatedAt })),
  ];
}
