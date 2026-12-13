import type { Metadata } from "next";
import Link from "next/link";
import { Heart } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ProductCard } from "@/components/catalog/product-card";
import { toCatalogProduct } from "@/server/catalog/queries";

export const metadata: Metadata = { title: "My wishlist" };

export default async function WishlistPage() {
  const session = await auth();
  const items = await prisma.wishlistItem.findMany({
    where: { userId: session!.user.id, product: { isActive: true, category: { isActive: true } } },
    include: { product: { include: { category: true } } },
    orderBy: { createdAt: "desc" },
  });
  const products = items.map((i) => toCatalogProduct(i.product));

  return (
    <div className="container space-y-6 py-10">
      <h1 className="text-3xl">My wishlist</h1>
      {products.length === 0 ? (
        <EmptyState
          icon={<Heart className="h-7 w-7" aria-hidden />}
          title="Your wishlist is empty"
          description="Tap the heart on any product to save it here."
          action={
            <Button asChild>
              <Link href="/shop">Browse products</Link>
            </Button>
          }
        />
      ) : (
        <ul
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          data-testid="wishlist"
        >
          {products.map((p) => (
            <li key={p.id}>
              <ProductCard product={p} wishlisted signedIn returnTo="/account/wishlist" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
