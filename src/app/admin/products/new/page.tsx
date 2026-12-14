import type { Metadata } from "next";
import Link from "next/link";
import { ProductForm } from "@/components/admin/product-form";
import { PageHeader } from "@/components/admin/ui";
import { imageLibrary } from "@/server/admin/images";
import { listCategories } from "@/server/admin/store";

export const metadata: Metadata = { title: "New product — Admin" };

export default async function NewProductPage() {
  const [categories, images] = await Promise.all([listCategories(), imageLibrary()]);
  return (
    <div className="space-y-4">
      <Link href="/admin/products" className="text-sm text-primary-600 hover:underline">
        ← Products
      </Link>
      <PageHeader title="New product" />
      <ProductForm categories={categories} images={images} />
    </div>
  );
}
