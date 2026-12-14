import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { CatalogProduct } from "@/lib/catalog/types";
import {
  applyFilters,
  buildFacets,
  mergeFilters,
  parseFilters,
  parseSort,
  sortProducts,
  type Facets,
  type Filters,
} from "@/lib/catalog/filters";
import { parseSearchQuery, type ParsedQuery } from "@/lib/catalog/search-query";
import type { Tier } from "@/lib/catalog/price";
import { DEFAULT_TIERS } from "@/lib/catalog/price";
import type { SortKey } from "@/lib/catalog/taxonomy";

export const PAGE_SIZE = 24;

type Row = Prisma.ProductGetPayload<{ include: { category: true } }>;
const n = (d: Prisma.Decimal | null) => (d === null ? null : Number(d));

export function toCatalogProduct(r: Row): CatalogProduct {
  return {
    id: r.id,
    slug: r.slug,
    sku: r.sku,
    name: r.name,
    categorySlug: r.category.slug,
    categoryName: r.category.name,
    variantGroup: r.variantGroup,
    applications: r.applications,
    shortDescription: r.shortDescription,
    images: r.images,
    price: r.price,
    mrp: r.mrp,
    priceOnRequest: r.priceOnRequest,
    stock: r.stock,
    lowStockThreshold: r.lowStockThreshold,
    warrantyMonths: r.warrantyMonths,
    isFeatured: r.isFeatured,
    isNew: r.isNew,
    isHazmat: r.isHazmat,
    ratingAvg: Number(r.ratingAvg),
    ratingCount: r.ratingCount,
    createdAt: r.createdAt.getTime(),
    chemistry: r.chemistry,
    cellFormat: r.cellFormat,
    nominalVoltage: n(r.nominalVoltage),
    capacityAh: n(r.capacityAh),
    energyWh: r.energyWh,
    configuration: r.configuration,
    seriesCount: r.seriesCount,
    contDischargeA: r.contDischargeA,
    peakDischargeA: r.peakDischargeA,
    cycleLife: r.cycleLife,
    weightKg: n(r.weightKg),
    lengthMm: r.lengthMm,
    widthMm: r.widthMm,
    heightMm: r.heightMm,
    connector: r.connector,
    bmsIncluded: r.bmsIncluded,
    bmsType: r.bmsType,
    tempMinC: r.tempMinC,
    tempMaxC: r.tempMaxC,
    certifications: r.certifications,
    chargerOutputV: n(r.chargerOutputV),
    chargerCurrentA: n(r.chargerCurrentA),
    controllerMaxA: r.controllerMaxA,
    motorPowerW: r.motorPowerW,
  };
}

/** Every purchasable (active) product. ~60 rows; filtering and facets run in memory on this set. */
export const loadCatalog = cache(async (): Promise<CatalogProduct[]> => {
  const rows = await prisma.product.findMany({
    where: { isActive: true, category: { isActive: true } },
    include: { category: true },
  });
  return rows.map(toCatalogProduct);
});

export const getCategories = cache(async () =>
  prisma.category.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
);

/**
 * Trigram text search (FR-SRCH-02). Every word must match name, SKU, category or description,
 * either as a substring or with `word_similarity ≥ 0.3` (so "lithum" still finds "lithium").
 * Returns product id → score, or null when there are no text words.
 */
export async function textSearchScores(words: string[]): Promise<Map<string, number> | null> {
  const terms = words.map((w) => w.toLowerCase()).filter((w) => w.length >= 2);
  if (terms.length === 0) return null;
  let scores: Map<string, number> | null = null;
  for (const term of terms) {
    const like = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
    const rows = await prisma.$queryRaw<{ id: string; score: number }[]>`
      SELECT p."id",
             (GREATEST(word_similarity(${term}, lower(p."name")) * 2,
                       word_similarity(${term}, lower(p."sku")),
                       word_similarity(${term}, lower(c."name")),
                       word_similarity(${term}, lower(p."shortDescription") || ' ' || lower(p."description")) * 0.5)
              + CASE WHEN lower(p."name") LIKE ${like} THEN 1 ELSE 0 END
              + CASE WHEN lower(p."sku") LIKE ${like} THEN 1 ELSE 0 END)::float8 AS score
      FROM "Product" p
      JOIN "Category" c ON c."id" = p."categoryId"
      WHERE p."isActive" AND c."isActive" AND (
            lower(p."name") LIKE ${like} OR lower(p."sku") LIKE ${like} OR lower(c."name") LIKE ${like}
         OR lower(p."description") LIKE ${like} OR lower(p."shortDescription") LIKE ${like}
         OR word_similarity(${term}, lower(p."name" || ' ' || p."sku" || ' ' || c."name" || ' ' || p."shortDescription" || ' ' || p."description")) >= 0.3)`;
    const next = new Map<string, number>();
    for (const r of rows) {
      if (scores === null) next.set(r.id, r.score);
      else if (scores.has(r.id)) next.set(r.id, scores.get(r.id)! + r.score);
    }
    scores = next;
  }
  return scores;
}

export type ListingScope = {
  /** Fixed by the route: /shop/[category] */
  categorySlug?: string;
  /** Fixed by the route: /applications/[application] */
  application?: string;
};

export type ListingParams = Record<string, string | string[] | undefined>;

export type ListingResult = {
  /** All matching products (filtered + sorted), before pagination. */
  total: number;
  /** The current page worth of products (page 1 shows PAGE_SIZE, page n shows n × PAGE_SIZE). */
  items: CatalogProduct[];
  page: number;
  hasMore: boolean;
  facets: Facets;
  /** Filters from the URL only (drives the checked state in the filter panel). */
  urlFilters: Filters;
  /** URL + search-derived filters (drives results and counts). */
  filters: Filters;
  parsed: ParsedQuery;
  q: string;
  sort: SortKey;
};

/** Browse/search listing: scope → text search → filters → sort → paginate. */
export async function getListing(
  scope: ListingScope,
  params: ListingParams,
): Promise<ListingResult> {
  const q = (Array.isArray(params.q) ? params.q[0] : params.q)?.trim().slice(0, 120) ?? "";
  const parsed = parseSearchQuery(q);
  const urlFilters = parseFilters(params);
  const filters = mergeFilters(urlFilters, parsed.filters);
  const sort = parseSort(params.sort);
  const pageRaw = Number(Array.isArray(params.page) ? params.page[0] : params.page);
  const page = Number.isInteger(pageRaw) && pageRaw > 0 ? Math.min(pageRaw, 50) : 1;

  let products = await loadCatalog();
  if (scope.categorySlug) products = products.filter((p) => p.categorySlug === scope.categorySlug);
  if (scope.application)
    products = products.filter((p) => p.applications.includes(scope.application!));

  const scores = await textSearchScores(parsed.text);
  if (scores) products = products.filter((p) => scores.has(p.id));

  // Facets describe the scope (route + text search); filters narrow within it.
  const facets = buildFacets(products, filters);
  const filtered = sortProducts(applyFilters(products, filters), sort, scores ?? undefined);
  const items = filtered.slice(0, page * PAGE_SIZE);
  return {
    total: filtered.length,
    items,
    page,
    hasMore: filtered.length > items.length,
    facets,
    urlFilters,
    filters,
    parsed,
    q,
    sort,
  };
}

export async function logZeroResults(query: string) {
  const q = query.trim().slice(0, 120);
  if (!q) return;
  try {
    await prisma.searchLog.create({ data: { query: q, resultCount: 0 } });
  } catch {
    /* logging must never break the page */
  }
}

// ───────── Product page

export type ReviewSort = "newest" | "highest" | "lowest";

export type ProductDetail = {
  product: CatalogProduct;
  description: string;
  documents: { label: string; path: string }[];
  tiers: Tier[];
  variants: CatalogProduct[];
  reviews: {
    id: string;
    rating: number;
    title: string;
    body: string;
    isVerifiedBuyer: boolean;
    createdAt: string;
    author: string;
  }[];
  breakdown: Record<1 | 2 | 3 | 4 | 5, number>;
};

/** "Sunita Rao" → "Sunita R." */
function shortName(name: string) {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest[rest.length - 1];
  return last ? `${first} ${last.charAt(0)}.` : (first ?? "Customer");
}

export async function getProductDetail(
  slug: string,
  reviewSort: ReviewSort,
): Promise<ProductDetail | null> {
  const row = await prisma.product.findFirst({
    where: { slug, isActive: true, category: { isActive: true } },
    include: {
      category: true,
      priceTiers: { orderBy: { minQty: "asc" } },
    },
  });
  if (!row) return null;
  const [variantRows, reviewRows, grouped] = await Promise.all([
    row.variantGroup
      ? prisma.product.findMany({
          where: { variantGroup: row.variantGroup, isActive: true },
          include: { category: true },
        })
      : Promise.resolve([] as Row[]),
    prisma.review.findMany({
      where: { productId: row.id, isHidden: false },
      include: { user: { select: { name: true } } },
      orderBy:
        reviewSort === "highest"
          ? [{ rating: "desc" }, { createdAt: "desc" }]
          : reviewSort === "lowest"
            ? [{ rating: "asc" }, { createdAt: "desc" }]
            : [{ createdAt: "desc" }],
    }),
    prisma.review.groupBy({
      by: ["rating"],
      where: { productId: row.id, isHidden: false },
      _count: { _all: true },
    }),
  ]);
  const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as ProductDetail["breakdown"];
  for (const g of grouped) breakdown[g.rating as 1 | 2 | 3 | 4 | 5] = g._count._all;
  const tiers: Tier[] = row.priceTiers.length
    ? row.priceTiers.map((t) => ({ minQty: t.minQty, discountPct: t.discountPct }))
    : DEFAULT_TIERS;
  const documents = Array.isArray(row.documents)
    ? (row.documents as { label: string; path: string }[])
    : [];
  return {
    product: toCatalogProduct(row),
    description: row.description,
    documents,
    tiers,
    variants: variantRows.map(toCatalogProduct),
    reviews: reviewRows.map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title,
      body: r.body,
      isVerifiedBuyer: r.isVerifiedBuyer,
      createdAt: r.createdAt.toISOString(),
      author: shortName(r.user.name),
    })),
    breakdown,
  };
}

export async function getProductsBySlugs(slugs: string[]): Promise<CatalogProduct[]> {
  const clean = Array.from(new Set(slugs.filter((s) => /^[a-z0-9-]{1,160}$/.test(s)))).slice(0, 12);
  if (!clean.length) return [];
  const rows = await prisma.product.findMany({
    where: { slug: { in: clean }, isActive: true, category: { isActive: true } },
    include: { category: true },
  });
  const byslug = new Map(rows.map((r) => [r.slug, toCatalogProduct(r)]));
  return clean.map((s) => byslug.get(s)).filter((p): p is CatalogProduct => !!p);
}

export type Suggestions = {
  products: {
    slug: string;
    name: string;
    price: number;
    priceOnRequest: boolean;
    image: string | null;
  }[];
  categories: { slug: string; name: string }[];
  articles: { slug: string; title: string }[];
};

/** Header search autocomplete (FR-SRCH-01): up to 6 products, 3 categories, 2 articles. */
export async function getSuggestions(q: string): Promise<Suggestions> {
  const parsed = parseSearchQuery(q);
  const scores = await textSearchScores(parsed.text);
  let products = await loadCatalog();
  if (scores) products = products.filter((p) => scores.has(p.id));
  products = sortProducts(
    applyFilters(products, mergeFilters(parseFilters({}), parsed.filters)),
    "relevance",
    scores ?? undefined,
  );
  const needle = q.trim().toLowerCase();
  const categories = (await getCategories())
    .filter(
      (c) =>
        c.name.toLowerCase().includes(needle) ||
        (needle.length >= 3 && c.slug.includes(needle.replace(/\s+/g, "-"))),
    )
    .slice(0, 3)
    .map((c) => ({ slug: c.slug, name: c.name }));
  return {
    products: products.slice(0, 6).map((p) => ({
      slug: p.slug,
      name: p.name,
      price: p.price,
      priceOnRequest: p.priceOnRequest,
      image: p.images[0] ?? null,
    })),
    categories,
    articles: [], // Learning hub arrives in P9
  };
}

// ───────── Per-user state

export async function getWishlistProductIds(userId: string | undefined): Promise<Set<string>> {
  if (!userId) return new Set();
  const rows = await prisma.wishlistItem.findMany({
    where: { userId },
    select: { productId: true },
  });
  return new Set(rows.map((r) => r.productId));
}

export async function getStockAlertProductIds(userId: string | undefined): Promise<Set<string>> {
  if (!userId) return new Set();
  const rows = await prisma.stockAlert.findMany({
    where: { userId, notifiedAt: null },
    select: { productId: true },
  });
  return new Set(rows.map((r) => r.productId));
}
