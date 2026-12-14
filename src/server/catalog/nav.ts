import { cache } from "react";
import { CATEGORY_NAV, type CategoryNav } from "@/lib/catalog/taxonomy";
import { getCategories } from "@/server/catalog/queries";

/** Menu categories: the active ones, in the admin's order, with their sub-links. */
export const navCategories = cache(async (): Promise<CategoryNav[]> => {
  const links = new Map(CATEGORY_NAV.map((c) => [c.slug, c.links]));
  return (await getCategories()).map((c) => ({
    slug: c.slug,
    name: c.name,
    links: links.get(c.slug) ?? [],
  }));
});
