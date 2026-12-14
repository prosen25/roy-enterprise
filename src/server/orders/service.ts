/**
 * Order placement, payment and fulfilment (FR-CHK, FR-ORD, BR-STK, SPEC §5.1).
 * Every change runs in one database transaction with the order or cart row locked, so
 * double submits and concurrent buyers cannot oversell or repeat a transition.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { estimateDelivery } from "@/lib/catalog/delivery";
import { formatOrderNo } from "@/lib/orders/format";
import { priceCart } from "@/lib/orders/pricing";
import { isMethodAvailable, type PaymentMethodCode } from "@/lib/orders/payment-methods";
import {
  canAdminCancel,
  canCustomerCancel,
  isAwaitingPayment,
  nextFulfilmentStatus,
} from "@/lib/orders/state";
import { notifier } from "@/server/adapters/notifier";
import { paymentProvider, type PaymentOutcome } from "@/server/adapters/payment";
import { shippingProvider } from "@/server/adapters/shipping";
import { PACK_LEAD_DAYS } from "@/lib/battery-math/pack";
import {
  couponUsage,
  describePack,
  findCart,
  isPackItem,
  isPurchasable,
  pricingFor,
  toPriceLine,
} from "@/server/cart";
import { writeAudit } from "@/server/admin/audit";
import { getSettings } from "@/server/settings";
import { notifyBackInStock } from "@/server/stock";

type Tx = Prisma.TransactionClient;

/** An error whose message is safe to show to the user. */
export class OrderError extends Error {}
export class StockError extends OrderError {
  constructor(productName: string) {
    super(`Sorry, ${productName} is out of stock or has too few units left.`);
  }
}

export const PAYMENT_RETRY_HOURS = 24;

const transaction = <T>(fn: (tx: Tx) => Promise<T>) =>
  prisma.$transaction(fn, { maxWait: 10_000, timeout: 20_000 });

export const orderInclude = {
  items: { orderBy: { createdAt: "asc" } },
  events: { orderBy: { createdAt: "asc" } },
  payments: { orderBy: { createdAt: "asc" } },
} satisfies Prisma.OrderInclude;

export type OrderWithDetails = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export type ShippingAddress = {
  name: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  pincode: string;
};

/** Order lines for custom packs keep their configuration in the snapshot. */
export const configurationOf = (item: { snapshot: Prisma.JsonValue }): string | null =>
  (item.snapshot as { configuration?: string } | null)?.configuration ?? null;
export const isPackLine = (item: { snapshot: Prisma.JsonValue }) => configurationOf(item) !== null;

const orderLink = (orderNo: string) => `/account/orders/${orderNo}`;

async function lockOrder(tx: Tx, orderId: string, userId?: string) {
  await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
  const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
  // Someone else's order is reported as missing, not forbidden.
  if (!order || (userId && order.userId !== userId)) throw new OrderError("Order not found.");
  return order;
}

type LockedOrder = Awaited<ReturnType<typeof lockOrder>>;

/** Stable product order avoids deadlocks between concurrent orders. */
const stockLines = (items: { productId: string | null; qty: number; name: string }[]) =>
  items
    .filter((i): i is { productId: string; qty: number; name: string } => !!i.productId)
    .sort((a, b) => a.productId.localeCompare(b.productId));

async function takeStock(tx: Tx, items: LockedOrder["items"]) {
  for (const i of stockLines(items)) {
    const r = await tx.product.updateMany({
      where: { id: i.productId, stock: { gte: i.qty } },
      data: { stock: { decrement: i.qty } },
    });
    if (r.count !== 1) throw new StockError(i.name);
  }
}

async function returnStock(tx: Tx, items: LockedOrder["items"]) {
  for (const i of stockLines(items)) {
    await tx.product.updateMany({
      where: { id: i.productId },
      data: { stock: { increment: i.qty } },
    });
    await notifyBackInStock(tx, i.productId);
  }
}

async function codAllowedAt(tx: Tx, pincode: string) {
  const pin = await tx.pinCode.findUnique({ where: { pincode } });
  return !!pin?.serviceable && pin.codAllowed;
}

/** Move an unpaid order to CONFIRMED: take stock, record the event and tell the customer. */
async function confirm(tx: Tx, order: LockedOrder, paid: boolean, note: string) {
  await takeStock(tx, order.items);
  await tx.order.update({
    where: { id: order.id },
    data: {
      status: "CONFIRMED",
      paymentStatus: paid ? "PAID" : "COD_DUE",
      stockHeld: true,
      confirmedAt: new Date(),
      events: { create: { status: "CONFIRMED", note, actor: paid ? "SYSTEM" : "USER" } },
    },
  });
  await notifier.notify(tx, order.userId, {
    type: "ORDER_CONFIRMED",
    title: `Order ${order.orderNo} confirmed`,
    body: paid ? "Payment received. We are preparing your order." : "Pay in cash on delivery.",
    link: orderLink(order.orderNo),
  });
}

/** FR-CHK-03: everything is recalculated here; nothing about price or stock comes from the browser. */
export async function placeOrder(input: {
  userId: string;
  addressId: string;
  method: PaymentMethodCode;
}) {
  const { userId, addressId, method } = input;
  await expireFailedOrders();
  return transaction(async (tx) => {
    // Locking the cart makes a double submit see an empty cart the second time.
    await tx.$queryRaw`SELECT "id" FROM "Cart" WHERE "userId" = ${userId} FOR UPDATE`;
    const cart = await findCart({ userId }, tx);
    if (!cart?.items.length) throw new OrderError("Your cart is empty.");

    const address = await tx.address.findFirst({ where: { id: addressId, userId } });
    if (!address) throw new OrderError("Choose a delivery address.");
    const pin = await tx.pinCode.findUnique({ where: { pincode: address.pincode } });
    if (!pin?.serviceable) throw new OrderError("Sorry, we don't deliver to this PIN code yet.");

    const pricing = await pricingFor(cart.items, tx);
    for (const item of cart.items) {
      if (isPackItem(item)) {
        const pack = describePack(item, pricing!);
        if (pack.issue) throw new OrderError(`${pack.name}: ${pack.issue}`);
        if (!pin.hazmatAllowed)
          throw new OrderError(
            `${pack.name} cannot be shipped to this PIN (lithium battery restrictions).`,
          );
        continue;
      }
      const { qty } = item;
      const product = item.product!;
      if (!isPurchasable(product))
        throw new OrderError(`${product.name} is no longer available. Remove it from your cart.`);
      if (product.stock < qty) throw new StockError(product.name);
      if (product.isHazmat && !pin.hazmatAllowed)
        throw new OrderError(
          `${product.name} cannot be shipped to this PIN (lithium battery restrictions).`,
        );
    }

    let coupon = null;
    if (cart.couponCode) {
      // Serialises redemptions so usage limits hold under concurrency.
      await tx.$queryRaw`SELECT "id" FROM "Coupon" WHERE "code" = ${cart.couponCode} FOR UPDATE`;
      coupon = await tx.coupon.findUnique({ where: { code: cart.couponCode } });
      if (!coupon) throw new OrderError("Your coupon no longer exists. Remove it from the cart.");
    }
    const settings = await getSettings(tx);
    const priced = priceCart(
      cart.items.map((i) => toPriceLine(i, pricing)),
      settings,
      { coupon, usage: coupon ? await couponUsage(coupon.id, userId, tx) : undefined },
    );
    const hasBuilderItems = cart.items.some(isPackItem);
    if (priced.coupon && !priced.coupon.ok)
      throw new OrderError(`Coupon ${cart.couponCode}: ${priced.coupon.error}`);
    if (
      !isMethodAvailable(method, {
        total: priced.total,
        codAllowed: pin.codAllowed,
        codLimit: settings.codLimit,
        hasBuilderItems,
      })
    )
      throw new OrderError("That payment method is not available for this order.");

    const now = new Date();
    const [seq] = await tx.$queryRaw<{ n: bigint }[]>`SELECT nextval('order_number_seq') AS n`;
    const shippingAddress: ShippingAddress = {
      name: address.name,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
    };
    const order = await tx.order.create({
      data: {
        orderNo: formatOrderNo(now, Number(seq!.n)),
        userId,
        status: "PENDING_PAYMENT",
        paymentStatus: "PENDING",
        paymentMethod: method,
        shippingAddress,
        billingGstin: address.gstin,
        couponCode: coupon?.code,
        subtotal: priced.subtotal,
        tierDiscount: priced.tierDiscount,
        couponDiscount: priced.couponDiscount,
        shippingFee: priced.shippingFee,
        hazmatFee: priced.hazmatFee,
        total: priced.total,
        taxablePaise: priced.taxablePaise,
        gstPaise: priced.gstPaise,
        // Custom packs are built before they ship (BR-STK).
        estimatedDelivery: estimateDelivery(
          now,
          pin.etaDays + (hasBuilderItems ? PACK_LEAD_DAYS : 0),
        ),
        items: {
          create: priced.lines.map((l, i) => {
            const item = cart.items[i]!;
            const amounts = {
              qty: l.qty,
              listPrice: l.price,
              unitPrice: l.unitPrice,
              lineTotal: l.lineTotal,
              couponShare: l.couponShare,
              gstRatePct: l.gstRatePct,
            };
            if (isPackItem(item)) {
              const pack = describePack(item, pricing!);
              return {
                ...amounts,
                packConfigId: item.packConfigId,
                name: pack.name,
                sku: pack.sku,
                snapshot: {
                  image: null,
                  isHazmat: true,
                  warrantyMonths: 12,
                  tierPct: 0,
                  configuration: pack.summary,
                },
              };
            }
            const p = item.product!;
            return {
              ...amounts,
              productId: p.id,
              name: p.name,
              sku: p.sku,
              snapshot: {
                image: p.images[0] ?? null,
                isHazmat: p.isHazmat,
                warrantyMonths: p.warrantyMonths,
                tierPct: l.tierPct,
              },
            };
          }),
        },
        events: { create: { status: "PENDING_PAYMENT", note: "Order placed", actor: "USER" } },
        ...(coupon ? { redemption: { create: { couponId: coupon.id, userId } } } : {}),
      },
      include: { items: true },
    });

    if (method === "COD") await confirm(tx, order, false, "Cash on delivery order");

    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    await tx.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
    return { id: order.id, orderNo: order.orderNo, method };
  });
}

async function recordFailure(tx: Tx, order: LockedOrder, note: string, ref: string): Promise<void> {
  await tx.order.update({
    where: { id: order.id },
    data: {
      status: "PAYMENT_FAILED",
      paymentStatus: "FAILED",
      payments: {
        create: {
          method: order.paymentMethod,
          amount: order.total,
          status: "FAILED",
          mockRef: ref,
        },
      },
      events: { create: { status: "PAYMENT_FAILED", note } },
    },
  });
  await notifier.notify(tx, order.userId, {
    type: "PAYMENT_FAILED",
    title: `Payment failed for ${order.orderNo}`,
    body: `Retry within ${PAYMENT_RETRY_HOURS} hours to keep your order.`,
    link: `/checkout/payment/${order.id}`,
  });
}

/** The mock payment screen's two buttons (FR-CHK-04/05). */
export async function completePayment(input: {
  orderId: string;
  userId: string;
  simulate: PaymentOutcome;
}): Promise<{ ok: true; orderNo: string } | { ok: false; orderNo: string; error: string }> {
  await expireFailedOrders();
  const attempt = (simulate: PaymentOutcome, failureNote: string) =>
    transaction(async (tx) => {
      const order = await lockOrder(tx, input.orderId, input.userId);
      // Cash and bank transfers are never confirmed by the customer's own screen.
      if (
        !isAwaitingPayment(order.status) ||
        order.paymentMethod === "COD" ||
        order.paymentMethod === "BANK_TRANSFER"
      )
        throw new OrderError("This order is not awaiting payment.");
      const charge = await paymentProvider.charge({
        orderNo: order.orderNo,
        amount: order.total,
        method: order.paymentMethod,
        simulate,
      });
      if (!charge.ok) {
        await recordFailure(tx, order, failureNote, charge.ref);
        return { ok: false as const, orderNo: order.orderNo, error: failureNote };
      }
      await confirm(tx, order, true, "Payment successful");
      await tx.payment.create({
        data: {
          orderId: order.id,
          method: order.paymentMethod,
          amount: order.total,
          status: "SUCCESS",
          mockRef: charge.ref,
        },
      });
      return { ok: true as const, orderNo: order.orderNo };
    });

  try {
    return await attempt(input.simulate, "Payment was declined (simulated)");
  } catch (e) {
    // Stock ran out between placing and paying: the success is rolled back and nothing is charged.
    if (e instanceof StockError) return attempt("failure", e.message);
    throw e;
  }
}

/** "Change method" on the retry page. Choosing COD confirms the order. */
export async function changePaymentMethod(input: {
  orderId: string;
  userId: string;
  method: PaymentMethodCode;
}) {
  return transaction(async (tx) => {
    const order = await lockOrder(tx, input.orderId, input.userId);
    if (!isAwaitingPayment(order.status))
      throw new OrderError("This order is not awaiting payment.");
    const { pincode } = order.shippingAddress as ShippingAddress;
    const settings = await getSettings(tx);
    if (
      !isMethodAvailable(input.method, {
        hasBuilderItems: order.items.some(isPackLine),
        total: order.total,
        codAllowed: await codAllowedAt(tx, pincode),
        codLimit: settings.codLimit,
      })
    )
      throw new OrderError("That payment method is not available for this order.");
    await tx.order.update({ where: { id: order.id }, data: { paymentMethod: input.method } });
    if (input.method === "COD")
      await confirm(tx, { ...order, paymentMethod: "COD" }, false, "Changed to cash on delivery");
    return { orderNo: order.orderNo, confirmed: input.method === "COD" };
  });
}

async function cancel(
  tx: Tx,
  order: LockedOrder,
  actor: "USER" | "ADMIN" | "SYSTEM",
  reason: string,
) {
  if (order.stockHeld) await returnStock(tx, order.items);
  // Restores the coupon's usage.
  await tx.couponRedemption.deleteMany({ where: { orderId: order.id } });
  const refund = order.paymentStatus === "PAID";
  if (refund) {
    const { ref } = await paymentProvider.refund({ orderNo: order.orderNo, amount: order.total });
    await tx.payment.create({
      data: {
        orderId: order.id,
        method: order.paymentMethod,
        amount: -order.total,
        status: "SUCCESS",
        mockRef: ref,
      },
    });
  }
  await tx.order.update({
    where: { id: order.id },
    data: {
      status: "CANCELLED",
      paymentStatus: refund ? "REFUNDED" : "PENDING",
      stockHeld: false,
      cancelReason: reason,
      events: { create: { status: "CANCELLED", note: reason, actor } },
    },
  });
  await notifier.notify(tx, order.userId, {
    type: "ORDER_CANCELLED",
    title: `Order ${order.orderNo} cancelled`,
    body: refund ? "A simulated refund has been recorded." : reason,
    link: orderLink(order.orderNo),
  });
}

export async function cancelOrder(input: {
  orderId: string;
  reason: string;
  by: { userId: string } | "ADMIN";
}) {
  const reason = input.reason.trim().slice(0, 300);
  if (!reason) throw new OrderError("Please give a reason for cancelling.");
  const userId = input.by === "ADMIN" ? undefined : input.by.userId;
  return transaction(async (tx) => {
    const order = await lockOrder(tx, input.orderId, userId);
    const allowed = userId ? canCustomerCancel(order.status) : canAdminCancel(order.status);
    if (!allowed) throw new OrderError("This order can no longer be cancelled.");
    await cancel(tx, order, userId ? "USER" : "ADMIN", reason);
    return { orderNo: order.orderNo };
  });
}

const FULFILMENT_MESSAGE: Record<
  string,
  { note: string; title: (no: string, awb: string) => string }
> = {
  PACKED: { note: "Packed at the warehouse", title: (no) => `Order ${no} has been packed` },
  SHIPPED: {
    note: "Handed to the courier",
    title: (no, awb) => `Order ${no} has been shipped (AWB ${awb})`,
  },
  OUT_FOR_DELIVERY: {
    note: "Out for delivery",
    title: (no) => `Order ${no} is out for delivery`,
  },
  DELIVERED: { note: "Delivered", title: (no) => `Order ${no} has been delivered` },
};

/** Admin "Advance status": one step forward. */
export async function advanceOrder(orderId: string) {
  return transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    const next = nextFulfilmentStatus(order.status);
    if (!next) throw new OrderError("This order cannot be advanced.");
    const shipment =
      next === "SHIPPED" ? await shippingProvider.createShipment(order.orderNo) : null;
    const message = FULFILMENT_MESSAGE[next]!;
    const collectCash = next === "DELIVERED" && order.paymentStatus === "COD_DUE";
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: next,
        ...shipment,
        ...(next === "DELIVERED" ? { deliveredAt: new Date() } : {}),
        ...(collectCash
          ? {
              paymentStatus: "PAID",
              payments: {
                create: {
                  method: "COD",
                  amount: order.total,
                  status: "SUCCESS",
                  mockRef: `COD-${order.orderNo}`,
                },
              },
            }
          : {}),
        events: { create: { status: next, note: message.note, actor: "ADMIN" } },
      },
    });
    const awb = shipment?.awbNumber ?? order.awbNumber ?? "";
    await notifier.notify(tx, order.userId, {
      type: `ORDER_${next}`,
      title: message.title(order.orderNo, awb),
      body: message.note,
      link: orderLink(order.orderNo),
    });
    return next;
  });
}

/** Demo helper: run every remaining step. */
export async function simulateDelivery(orderId: string) {
  let status = await advanceOrder(orderId);
  while (status !== "DELIVERED") status = await advanceOrder(orderId);
  return status;
}

/** The money has arrived (SPEC §7.4). Only an admin can say so. */
export async function markBankTransferPaid(orderId: string, actorId: string) {
  return transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (order.paymentMethod !== "BANK_TRANSFER" || !isAwaitingPayment(order.status))
      throw new OrderError("This order is not waiting for a bank transfer.");
    await confirm(tx, order, true, "Bank transfer received");
    await tx.payment.create({
      data: {
        orderId: order.id,
        method: order.paymentMethod,
        amount: order.total,
        status: "SUCCESS",
        mockRef: `BANK-${order.orderNo}`,
      },
    });
    await writeAudit(tx, actorId, {
      action: "MARK_PAID",
      entity: "Order",
      entityId: order.id,
      before: { status: order.status, paymentStatus: order.paymentStatus },
      after: { status: "CONFIRMED", paymentStatus: "PAID" },
    });
    return { orderNo: order.orderNo };
  });
}

/** There are no scheduled jobs: the 24-hour auto-cancel is applied when orders are read. */
export async function expireFailedOrders(now = new Date()) {
  const cutoff = new Date(now.getTime() - PAYMENT_RETRY_HOURS * 3_600_000);
  const stale = await prisma.order.findMany({
    where: { status: "PAYMENT_FAILED", updatedAt: { lt: cutoff } },
    select: { id: true },
  });
  for (const { id } of stale) {
    await transaction(async (tx) => {
      const order = await lockOrder(tx, id);
      if (order.status === "PAYMENT_FAILED" && order.updatedAt < cutoff)
        await cancel(tx, order, "SYSTEM", "Payment was not completed within 24 hours");
    });
  }
}

export async function listOrders(userId: string, take?: number) {
  await expireFailedOrders();
  return prisma.order.findMany({
    where: { userId },
    include: { items: true },
    orderBy: { createdAt: "desc" },
    take,
  });
}

export async function getOrder(where: { id: string } | { orderNo: string }, userId?: string) {
  await expireFailedOrders();
  const order = await prisma.order.findUnique({ where, include: orderInclude });
  if (!order || (userId && order.userId !== userId)) return null;
  return order;
}

/** FR-ORD-06: the order number and the account email must both match. */
export async function trackOrder(orderNo: string, email: string) {
  const order = await getOrder({ orderNo: orderNo.trim().toUpperCase() });
  if (!order) return null;
  const user = await prisma.user.findUnique({
    where: { id: order.userId },
    select: { email: true },
  });
  return user?.email.toLowerCase() === email.trim().toLowerCase() ? order : null;
}
