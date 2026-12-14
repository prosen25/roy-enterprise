import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm, type ProductValues } from "@/components/admin/product-form";
import { PageHeader } from "@/components/admin/ui";
import { prisma } from "@/lib/prisma";
import { imageLibrary } from "@/server/admin/images";
import { listCategories } from "@/server/admin/store";

export const metadata: Metadata = { title: "Edit product — Admin" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [product, categories, images] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      include: { priceTiers: { orderBy: { minQty: "asc" } } },
    }),
    listCategories(),
    imageLibrary(),
  ]);
  if (!product) notFound();
  // Plain values for the client form (Decimals and Dates cannot cross).
  const { priceTiers, ...fields } = product;
  const values: ProductValues = {
    ...(JSON.parse(JSON.stringify(fields)) as ProductValues),
    tiers: priceTiers.map(({ minQty, discountPct }) => ({ minQty, discountPct })),
  };

  return (
    <div className="space-y-4">
      <Link href="/admin/products" className="text-sm text-primary-600 hover:underline">
        ← Products
      </Link>
      <PageHeader
        title={product.name}
        action={
          product.isActive && (
            <Link href={`/product/${product.slug}`} className="text-sm text-primary-600 underline">
              View in the shop
            </Link>
          )
        }
      />
      <ProductForm product={values} categories={categories} images={images} />
    </div>
  );
}
