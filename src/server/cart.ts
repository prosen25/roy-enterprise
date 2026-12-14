/**
 * Cart data access (FR-CRT, BR-STK). No Next.js imports, so it can be integration-tested.
 * A cart belongs to a signed-in user or to a guest's anonymous cookie id.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_TIERS, type Tier } from "@/lib/catalog/price";
import { priceCart, upsellHint, type CouponUsage, type PricedCart } from "@/lib/orders/pricing";
import { getSettings } from "@/server/settings";
import { packName, packSummary, type PackPricing } from "@/lib/battery-math/pack";
import { specToQuery } from "@/lib/builder/params";
import type { CompatProduct } from "@/lib/battery-math/compatibility";
import {
  buildOf,
  BuilderError,
  designColumns,
  dropSnapshot,
  getPricing,
  newShareCode,
  resolveSpec,
  specOf,
} from "@/server/builder";

type Db = Prisma.TransactionClient;
export type CartOwner = { userId: string } | { anonymousId: string };

export class CartError extends Error {}

/** Custom packs have no stock limit (BR-STK); this only caps a single line. */
export const MAX_PACK_QTY = 50;

export const cartItemInclude = {
  product: { include: { category: true, priceTiers: true } },
  packConfig: { include: { cell: true } },
} satisfies Prisma.CartItemInclude;

export type CartItemRow = Prisma.CartItemGetPayload<{ include: typeof cartItemInclude }>;

export const tiersOf = (p: { priceTiers: Tier[] }): Tier[] =>
  p.priceTiers.length ? p.priceTiers : DEFAULT_TIERS;

type ProductRow = NonNullable<CartItemRow["product"]>;
export type ProductItem = CartItemRow & { productId: string; product: ProductRow };
export type PackItem = CartItemRow & {
  packConfigId: string;
  packConfig: NonNullable<CartItemRow["packConfig"]>;
};

export const isPackItem = (i: CartItemRow): i is PackItem => i.packConfig !== null;
export const isProductItem = (i: CartItemRow): i is ProductItem => i.product !== null;

/** What identifies a line in cart actions: the product id, or the pack config id. */
export const lineKey = (i: CartItemRow) => (i.productId ?? i.packConfigId)!;

export const isPurchasable = (p: ProductRow) =>
  p.isActive && p.category.isActive && !p.priceOnRequest;

/** Price inputs, loaded only when the cart holds a custom pack. */
export const pricingFor = async (
  items: CartItemRow[],
  db: Db = prisma,
): Promise<PackPricing | null> => (items.some(isPackItem) ? getPricing(db) : null);

/** A custom pack as sold: name, specs and today's price (BR-PRC-3: no quantity tiers). */
export function describePack(item: PackItem, pricing: PackPricing) {
  const { spec, cell, built } = buildOf(item.packConfig, pricing);
  const issue =
    !item.packConfig.cell.isActive || built.errors.length || !built.standard
      ? "This configuration can no longer be built. Remove it to continue."
      : null;
  return {
    built,
    issue,
    name: packName(spec, built, cell),
    summary: packSummary(spec, built, cell),
    sku: `RE-PACK-${spec.series}S${spec.parallel}P`,
  };
}

/** A custom pack as the compatibility checker sees it (SPEC §6.4). */
function packAsProduct(item: PackItem, pricing: PackPricing): CompatProduct {
  const { spec, cell, built } = buildOf(item.packConfig, pricing);
  return {
    id: item.packConfigId,
    name: packName(spec, built, cell),
    categorySlug: "ev-battery-packs",
    chemistry: cell.chemistry,
    cellFormat: null,
    nominalVoltage: built.nominalV,
    capacityAh: built.capacityAh,
    seriesCount: spec.series,
    contDischargeA: built.maxContinuousA,
    bmsIncluded: true,
    chargerOutputV: null,
    chargerCurrentA: null,
    controllerMaxA: null,
    motorPowerW: null,
  };
}

export function toPriceLine(i: CartItemRow, pricing: PackPricing | null) {
  if (isPackItem(i))
    return {
      productId: i.packConfigId,
      qty: i.qty,
      price: describePack(i, pricing!).built.unitPrice,
      tiers: [],
      categorySlug: "custom-pack",
      gstRatePct: pricing!.gstPct,
      isHazmat: true,
    };
  const p = i.product!;
  return {
    productId: p.id,
    qty: i.qty,
    price: p.price,
    tiers: tiersOf(p),
    categorySlug: p.category.slug,
    gstRatePct: p.category.gstRatePct,
    isHazmat: p.isHazmat,
  };
}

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

/**
 * Add a custom pack. Only the description is taken from the browser; the server validates it and
 * prices it (FR-PB). An identical pack already in the cart gets the extra units.
 */
export async function addPackToCart(owner: CartOwner, input: unknown, qty: number) {
  if (!Number.isInteger(qty) || qty < 1) throw new CartError("Choose a quantity of at least 1.");
  let resolved;
  try {
    resolved = await resolveSpec(input);
  } catch (e) {
    if (e instanceof BuilderError) throw new CartError(e.message);
    throw e;
  }
  const { spec, cellOptionId, cell, built } = resolved;
  if (!built.standard) throw new CartError("This pack needs custom engineering. Request a quote.");
  const cart = await ensureCart(owner);
  const design = designColumns(spec, cellOptionId);
  const existing = await prisma.cartItem.findFirst({
    where: { cartId: cart.id, packConfig: design },
  });
  const wanted = (existing?.qty ?? 0) + qty;
  const next = Math.min(wanted, MAX_PACK_QTY);
  if (existing) await prisma.cartItem.update({ where: { id: existing.id }, data: { qty: next } });
  else
    await prisma.$transaction(async (tx) => {
      const snapshot = await tx.packConfig.create({
        data: { ...design, shareCode: newShareCode() },
      });
      await tx.cartItem.create({ data: { cartId: cart.id, packConfigId: snapshot.id, qty: next } });
    });
  return {
    name: packName(spec, built, cell),
    qty: next,
    added: next - (existing?.qty ?? 0),
    capped: next < wanted,
  };
}

export async function setQty(owner: CartOwner, key: string, qty: number) {
  if (!Number.isInteger(qty) || qty < 1) throw new CartError("Choose a quantity of at least 1.");
  const cart = await findCart(owner);
  const item = cart?.items.find((i) => lineKey(i) === key);
  if (!item) throw new CartError("That item is no longer in your cart.");
  const max = isPackItem(item) ? MAX_PACK_QTY : (await purchasable(key, prisma)).stock;
  const next = Math.min(qty, max);
  await prisma.cartItem.update({ where: { id: item.id }, data: { qty: next } });
  return { qty: next, capped: next < qty };
}

export async function removeItem(owner: CartOwner, key: string) {
  const cart = await prisma.cart.findUnique({ where: owner });
  if (!cart) return;
  await prisma.cartItem.deleteMany({
    where: { cartId: cart.id, OR: [{ productId: key }, { packConfigId: key }] },
  });
  await dropSnapshot(key);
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
  const pricing = await pricingFor(cart.items);
  const lines = cart.items.map((i) => toPriceLine(i, pricing));
  const priced = priceCart(lines, await getSettings(), {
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
      // A pack line carries its own configuration, so it simply changes cart.
      if (!isProductItem(item)) {
        await tx.cartItem.update({ where: { id: item.id }, data: { cartId: cart.id } });
        continue;
      }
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
  /** Product id or pack config id. */
  key: string;
  /** Null for a custom pack. */
  productId: string | null;
  href: string;
  /** Custom packs: the configuration, and the build-time note. */
  summary: string | null;
  builtToOrder: boolean;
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
  /** Custom packs, for the charger compatibility warning. */
  packs: CompatProduct[];
  hasIssues: boolean;
  count: number;
};

const chipsOf = (p: ProductRow) =>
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
  const pricing = await pricingFor(items);
  const {
    lines,
    coupon: couponResult,
    ...totals
  } = priceCart(
    items.map((i) => toPriceLine(i, pricing)),
    await getSettings(),
    { coupon, usage: coupon ? await couponUsage(coupon.id, userId) : undefined },
  );
  const view: CartLineView[] = items.map((item, i) => {
    const priced = lines[i]!;
    const amounts = {
      key: lineKey(item),
      qty: item.qty,
      price: priced.price,
      unitPrice: priced.unitPrice,
      lineTotal: priced.lineTotal,
      tierPct: priced.tierPct,
      isHazmat: priced.isHazmat,
    };
    if (isPackItem(item)) {
      const pack = describePack(item, pricing!);
      return {
        ...amounts,
        productId: null,
        href: `/pack-builder?${specToQuery(specOf(item.packConfig))}`,
        name: pack.name,
        image: null,
        chips: "",
        summary: pack.summary,
        builtToOrder: true,
        stock: MAX_PACK_QTY,
        upsell: null,
        issue: pack.issue,
      };
    }
    const p = item.product!;
    const issue = !isPurchasable(p)
      ? "No longer available. Remove it to continue."
      : p.stock <= 0
        ? "Out of stock. Remove it to continue."
        : item.qty > p.stock
          ? `Only ${p.stock} left. Reduce the quantity to continue.`
          : null;
    return {
      ...amounts,
      productId: p.id,
      href: `/product/${p.slug}`,
      name: p.name,
      image: p.images[0] ?? null,
      chips: chipsOf(p),
      summary: null,
      builtToOrder: false,
      stock: p.stock,
      upsell: upsellHint(tiersOf(p), item.qty, p.stock),
      issue,
    };
  });
  return {
    lines: view,
    totals,
    couponCode: cart?.couponCode ?? null,
    couponError: couponResult && !couponResult.ok ? couponResult.error : null,
    packs: items.filter(isPackItem).map((i) => packAsProduct(i, pricing!)),
    hasIssues: view.some((l) => l.issue),
    count: view.reduce((s, l) => s + l.qty, 0),
  };
}
