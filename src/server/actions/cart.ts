"use server";

import { revalidatePath } from "next/cache";
import { features } from "@/lib/features";
import { prisma } from "@/lib/prisma";
import { estimateDelivery, PIN_REGEX } from "@/lib/catalog/delivery";
import * as cart from "@/server/cart";
import { cartOwnerForWrite, currentCartOwner, customerId } from "@/server/session";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

export type AddResult =
  | {
      ok: true;
      name: string;
      image: string | null;
      added: number;
      qty: number;
      capped: boolean;
      count: number;
      total: number;
    }
  | { ok: false; error: string };

const CANNOT_SHOP = "Cart is not available for this account.";

/** Run a cart change for the current owner and refresh every page that shows the cart. */
async function mutate(
  create: boolean,
  run: (owner: cart.CartOwner) => Promise<string | void>,
): Promise<ActionResult> {
  if (!features.cart) return { ok: false, error: CANNOT_SHOP };
  const owner = create ? await cartOwnerForWrite() : await currentCartOwner();
  if (!owner) return { ok: false, error: CANNOT_SHOP };
  try {
    const message = await run(owner);
    revalidatePath("/", "layout");
    return { ok: true, message: message ?? undefined };
  } catch (e) {
    if (e instanceof cart.CartError) return { ok: false, error: e.message };
    throw e;
  }
}

export async function addToCartAction(productId: string, qty: number): Promise<AddResult> {
  if (!features.cart) return { ok: false, error: CANNOT_SHOP };
  const owner = await cartOwnerForWrite();
  if (!owner) return { ok: false, error: CANNOT_SHOP };
  try {
    const r = await cart.addToCart(owner, String(productId), qty);
    const view = await cart.getCartView(owner);
    revalidatePath("/", "layout");
    return {
      ok: true,
      name: r.product.name,
      image: r.product.images[0] ?? null,
      added: r.added,
      qty: r.qty,
      capped: r.capped,
      count: view.count,
      total: view.totals.subtotal - view.totals.tierDiscount,
    };
  } catch (e) {
    if (e instanceof cart.CartError) return { ok: false, error: e.message };
    throw e;
  }
}

export async function addPackToCartAction(spec: unknown): Promise<AddResult> {
  if (!features.cart || !features.packBuilder) return { ok: false, error: CANNOT_SHOP };
  const owner = await cartOwnerForWrite();
  if (!owner) return { ok: false, error: CANNOT_SHOP };
  try {
    const r = await cart.addPackToCart(owner, spec, 1);
    const view = await cart.getCartView(owner);
    revalidatePath("/", "layout");
    return {
      ok: true,
      name: r.name,
      image: null,
      added: r.added,
      qty: r.qty,
      capped: r.capped,
      count: view.count,
      total: view.totals.subtotal - view.totals.tierDiscount,
    };
  } catch (e) {
    if (e instanceof cart.CartError) return { ok: false, error: e.message };
    throw e;
  }
}

export async function setQtyAction(productId: string, qty: number) {
  return mutate(false, async (owner) => {
    const r = await cart.setQty(owner, productId, qty);
    if (r.capped) return `Only ${r.qty} available.`;
  });
}

export async function removeItemAction(productId: string) {
  return mutate(false, (owner) => cart.removeItem(owner, productId));
}

export async function moveToWishlistAction(productId: string) {
  return mutate(false, async (owner) => {
    if (!("userId" in owner)) throw new cart.CartError("Log in to use your wishlist.");
    await cart.moveToWishlist(owner.userId, productId);
    return "Moved to wishlist";
  });
}

export async function applyCouponAction(code: string) {
  return mutate(false, async (owner) => {
    const r = await cart.applyCoupon(owner, code);
    return `${r.code} applied`;
  });
}

export async function removeCouponAction() {
  return mutate(false, (owner) => cart.removeCoupon(owner));
}

export type CartPinResult =
  | { status: "invalid" | "not-serviceable" }
  | { status: "ok"; city: string; etaDate: string; blocked: string[] };

/** BR-SHP check for the whole cart; checkout enforces it again. */
export async function checkCartPinAction(pin: string): Promise<CartPinResult> {
  const code = pin.trim();
  if (!PIN_REGEX.test(code)) return { status: "invalid" };
  const row = await prisma.pinCode.findUnique({ where: { pincode: code } });
  if (!row?.serviceable) return { status: "not-serviceable" };
  const owner = await currentCartOwner();
  const items = owner ? ((await cart.findCart(owner))?.items ?? []) : [];
  return {
    status: "ok",
    city: row.city,
    etaDate: estimateDelivery(new Date(), row.etaDays).toISOString(),
    blocked: row.hazmatAllowed ? [] : await hazmatNames(items),
  };
}

async function hazmatNames(items: cart.CartItemRow[]) {
  const pricing = await cart.pricingFor(items);
  return items.flatMap((i) => {
    if (cart.isPackItem(i)) return [cart.describePack(i, pricing!).name];
    return i.product!.isHazmat ? [i.product!.name] : [];
  });
}

export async function reorderAction(orderId: string): Promise<ActionResult> {
  const userId = await customerId();
  if (!userId) return { ok: false, error: CANNOT_SHOP };
  const { reorder } = await import("@/server/orders/reorder");
  try {
    const { added, skipped } = await reorder(orderId, userId);
    revalidatePath("/", "layout");
    if (!added && skipped.length)
      return { ok: false, error: `Nothing could be added: ${skipped.join(", ")}.` };
    return {
      ok: true,
      message: skipped.length ? `Added. Not available: ${skipped.join(", ")}.` : "Added to cart",
    };
  } catch (e) {
    if (e instanceof cart.CartError) return { ok: false, error: e.message };
    throw e;
  }
}
