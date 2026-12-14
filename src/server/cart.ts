/**
 * Cart data access (FR-CRT, BR-STK). No Next.js imports, so it can be integration-tested.
 * A cart belongs to a signed-in user or to a guest's anonymous cookie id.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_TIERS, type Tier } from "@/lib/catalog/price";
import { priceCart, upsellHint, type CouponUsage, type PricedCart } from "@/lib/orders/pricing";
import { getSettings } from "@/server/settings";

type Db = Prisma.TransactionClient;
export type CartOwner = { userId: string } | { anonymousId: string };

export class CartError extends Error {}

export const cartItemInclude = {
  product: { include: { category: true, priceTiers: true } },
} satisfies Prisma.CartItemInclude;

export type CartItemRow = Prisma.CartItemGetPayload<{ include: typeof cartItemInclude }>;

export const tiersOf = (p: { priceTiers: Tier[] }): Tier[] =>
  p.priceTiers.length ? p.priceTiers : DEFAULT_TIERS;

export const isPurchasable = (p: CartItemRow["product"]) =>
  p.isActive && p.category.isActive && !p.priceOnRequest;

export const toPriceLine = (i: CartItemRow) => ({
  productId: i.productId,
  qty: i.qty,
  price: i.product.price,
  tiers: tiersOf(i.product),
  categorySlug: i.product.category.slug,
  gstRatePct: i.product.category.gstRatePct,
  isHazmat: i.product.isHazmat,
});

export async function findCart(owner: CartOwner, db: Db = prisma) {
  return db.cart.findUnique({
    where: owner,
    include: { items: { include: cartItemInclude, orderBy: { createdAt: "asc" } } },
  });
}

const ensureCart = (owner: CartOwner, db: Db = prisma) =>
  db.cart.upsert({ where: owner, update: {}, create: owner });

export async function couponUsage(
  couponId: string,
  userId: string | null,
  db: Db = prisma,
): Promise<CouponUsage> {
  const [total, byUser, userOrders] = await Promise.all([
    db.couponRedemption.count({ where: { couponId } }),
    userId ? db.couponRedemption.count({ where: { couponId, userId } }) : 0,
    userId ? db.order.count({ where: { userId, status: { not: "CANCELLED" } } }) : 0,
  ]);
  return { total, byUser, userOrders };
}

async function purchasable(productId: string, db: Db) {
  const p = await db.product.findUnique({
    where: { id: productId },
    include: { category: true, priceTiers: true },
  });
  if (!p || !isPurchasable(p)) throw new CartError("This product cannot be bought online.");
  if (p.stock <= 0) throw new CartError(`${p.name} is out of stock.`);
  return p;
}

/** Add units, never beyond available stock (BR-STK). Returns what the cart now holds. */
export async function addToCart(owner: CartOwner, productId: string, qty: number) {
  if (!Number.isInteger(qty) || qty < 1) throw new CartError("Choose a quantity of at least 1.");
  const product = await purchasable(productId, prisma);
  const cart = await ensureCart(owner);
  const key = { cartId_productId: { cartId: cart.id, productId } };
  const existing = await prisma.cartItem.findUnique({ where: key });
  const wanted = (existing?.qty ?? 0) + qty;
  const next = Math.min(wanted, product.stock);
  await prisma.cartItem.upsert({
    where: key,
    update: { qty: next },
    create: { cartId: cart.id, productId, qty: next },
  });
  return { product, qty: next, added: next - (existing?.qty ?? 0), capped: next < wanted };
}

export async function setQty(owner: CartOwner, productId: string, qty: number) {
  if (!Number.isInteger(qty) || qty < 1) throw new CartError("Choose a quantity of at least 1.");
  const cart = await findCart(owner);
  const item = cart?.items.find((i) => i.productId === productId);
  if (!item) throw new CartError("That item is no longer in your cart.");
  const next = Math.min(qty, (await purchasable(productId, prisma)).stock);
  await prisma.cartItem.update({ where: { id: item.id }, data: { qty: next } });
  return { qty: next, capped: next < qty };
}

export async function removeItem(owner: CartOwner, productId: string) {
  const cart = await prisma.cart.findUnique({ where: owner });
  if (cart) await prisma.cartItem.deleteMany({ where: { cartId: cart.id, productId } });
}

export async function moveToWishlist(userId: string, productId: string) {
  await prisma.wishlistItem.upsert({
    where: { userId_productId: { userId, productId } },
    update: {},
    create: { userId, productId },
  });
  await removeItem({ userId }, productId);
}

/** Apply a coupon; it is stored only if it is valid for the cart right now. */
export async function applyCoupon(owner: CartOwner, rawCode: string) {
  const code = rawCode.trim().toUpperCase().slice(0, 40);
  if (!code) throw new CartError("Enter a coupon code.");
  const cart = await findCart(owner);
  if (!cart?.items.length) throw new CartError("Your cart is empty.");
  const coupon = await prisma.coupon.findUnique({ where: { code } });
  if (!coupon) throw new CartError("That coupon code does not exist.");
  const userId = "userId" in owner ? owner.userId : null;
  const priced = priceCart(cart.items.map(toPriceLine), await getSettings(), {
    coupon,
    usage: await couponUsage(coupon.id, userId),
  });
  if (!priced.coupon?.ok) throw new CartError(priced.coupon?.error ?? "Coupon cannot be applied.");
  await prisma.cart.update({ where: { id: cart.id }, data: { couponCode: code } });
  return { code, discount: priced.coupon.discount };
}

export async function removeCoupon(owner: CartOwner) {
  await prisma.cart.updateMany({ where: owner, data: { couponCode: null } });
}

/** FR-CRT-05: quantities are added together, capped by stock; the guest cart is then removed. */
export async function mergeCarts(anonymousId: string, userId: string) {
  await prisma.$transaction(async (tx) => {
    const guest = await findCart({ anonymousId }, tx);
    if (!guest) return;
    const cart = await ensureCart({ userId }, tx);
    for (const item of guest.items) {
      const key = { cartId_productId: { cartId: cart.id, productId: item.productId } };
      const existing = await tx.cartItem.findUnique({ where: key });
      const qty = Math.min((existing?.qty ?? 0) + item.qty, item.product.stock);
      if (qty < 1) continue;
      await tx.cartItem.upsert({
        where: key,
        update: { qty },
        create: { cartId: cart.id, productId: item.productId, qty },
      });
    }
    if (guest.couponCode && !cart.couponCode)
      await tx.cart.update({ where: { id: cart.id }, data: { couponCode: guest.couponCode } });
    await tx.cart.delete({ where: { id: guest.id } });
  });
}

export async function cartCount(owner: CartOwner | null) {
  if (!owner) return 0;
  const r = await prisma.cartItem.aggregate({ where: { cart: owner }, _sum: { qty: true } });
  return r._sum.qty ?? 0;
}

export type CartLineView = {
  productId: string;
  slug: string;
  name: string;
  image: string | null;
  chips: string;
  qty: number;
  stock: number;
  price: number;
  unitPrice: number;
  lineTotal: number;
  tierPct: number;
  isHazmat: boolean;
  upsell: string | null;
  /** Set when the line blocks checkout. */
  issue: string | null;
};

export type CartView = {
  lines: CartLineView[];
  totals: Omit<PricedCart, "lines" | "coupon">;
  couponCode: string | null;
  couponError: string | null;
  hasIssues: boolean;
  count: number;
};

const chipsOf = (p: CartItemRow["product"]) =>
  [
    p.nominalVoltage && `${Number(p.nominalVoltage)} V`,
    p.capacityAh && `${Number(p.capacityAh)} Ah`,
    p.chemistry,
  ]
    .filter(Boolean)
    .join(" · ");

export async function getCartView(owner: CartOwner | null): Promise<CartView> {
  const cart = owner ? await findCart(owner) : null;
  const items = cart?.items ?? [];
  const userId = owner && "userId" in owner ? owner.userId : null;
  const coupon = cart?.couponCode
    ? await prisma.coupon.findUnique({ where: { code: cart.couponCode } })
    : null;
  const {
    lines,
    coupon: couponResult,
    ...totals
  } = priceCart(items.map(toPriceLine), await getSettings(), {
    coupon,
    usage: coupon ? await couponUsage(coupon.id, userId) : undefined,
  });
  const view: CartLineView[] = items.map((item, i) => {
    const p = item.product;
    const priced = lines[i]!;
    const issue = !isPurchasable(p)
      ? "No longer available. Remove it to continue."
      : p.stock <= 0
        ? "Out of stock. Remove it to continue."
        : item.qty > p.stock
          ? `Only ${p.stock} left. Reduce the quantity to continue.`
          : null;
    return {
      productId: p.id,
      slug: p.slug,
      name: p.name,
      image: p.images[0] ?? null,
      chips: chipsOf(p),
      qty: item.qty,
      stock: p.stock,
      price: p.price,
      unitPrice: priced.unitPrice,
      lineTotal: priced.lineTotal,
      tierPct: priced.tierPct,
      isHazmat: p.isHazmat,
      upsell: upsellHint(tiersOf(p), item.qty, p.stock),
      issue,
    };
  });
  return {
    lines: view,
    totals,
    couponCode: cart?.couponCode ?? null,
    couponError: couponResult && !couponResult.ok ? couponResult.error : null,
    hasIssues: view.some((l) => l.issue),
    count: view.reduce((s, l) => s + l.qty, 0),
  };
}
