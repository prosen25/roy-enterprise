"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { evaluatePin, PIN_REGEX, type PinResult } from "@/lib/catalog/delivery";
import { getProductsBySlugs } from "@/server/catalog/queries";
import type { CatalogProduct } from "@/lib/catalog/types";

export type ToggleResult =
  { ok: true; active: boolean } | { ok: false; reason: "login" | "not-found" };

/** Add or remove a product from the signed-in user's wishlist (FR-CAT-08). */
export async function toggleWishlist(productId: string): Promise<ToggleResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, reason: "login" };
  const userId = session.user.id;
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true },
  });
  if (!product) return { ok: false, reason: "not-found" };
  const existing = await prisma.wishlistItem.findUnique({
    where: { userId_productId: { userId, productId } },
  });
  if (existing) {
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
  } else {
    await prisma.wishlistItem.create({ data: { userId, productId } });
  }
  revalidatePath("/account/wishlist");
  return { ok: true, active: !existing };
}

/** "Notify me when back in stock": one alert per user and product (AC). */
export async function notifyMe(productId: string): Promise<ToggleResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, reason: "login" };
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true },
  });
  if (!product) return { ok: false, reason: "not-found" };
  const userId = session.user.id;
  await prisma.stockAlert.upsert({
    where: { userId_productId: { userId, productId } },
    // Asking again after being told waits for the next restock.
    update: { notifiedAt: null },
    create: { userId, productId },
  });
  return { ok: true, active: true };
}

/** PIN-code serviceability and delivery estimate for the product page (BR-SHP). */
export async function checkPin(pin: string, productId: string): Promise<PinResult> {
  const code = pin.trim();
  if (!PIN_REGEX.test(code)) return { status: "invalid" };
  const [row, product] = await Promise.all([
    prisma.pinCode.findUnique({ where: { pincode: code } }),
    prisma.product.findUnique({ where: { id: productId }, select: { isHazmat: true } }),
  ]);
  return evaluatePin(row, product?.isHazmat ?? false);
}

/** Cards for the "Recently viewed" strip, whose slugs live in the browser (FR-CAT-07). */
export async function fetchProductCards(slugs: string[]): Promise<CatalogProduct[]> {
  return getProductsBySlugs(slugs.slice(0, 8));
}
