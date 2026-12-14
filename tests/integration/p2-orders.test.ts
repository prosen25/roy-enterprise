import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { addToCart, applyCoupon, findCart, getCartView, mergeCarts, setQty } from "@/server/cart";
import { buildInvoice, INVOICE_WATERMARK, invoiceLines } from "@/server/orders/invoice";
import { reorder } from "@/server/orders/reorder";
import {
  advanceOrder,
  cancelOrder,
  changePaymentMethod,
  completePayment,
  expireFailedOrders,
  getOrder,
  placeOrder,
  simulateDelivery,
  trackOrder,
} from "@/server/orders/service";
import { createReview, reviewEligibility } from "@/server/reviews";
import { getSettings } from "@/server/settings";

// Needs a migrated and seeded database: `pnpm db:migrate && pnpm db:seed`.
// Uses its own products and users, which are removed afterwards.
const run = `it${Date.now()}`;
const userIds: string[] = [];
const productIds: string[] = [];
let categoryId = "";

beforeAll(async () => {
  categoryId = (await prisma.category.findUniqueOrThrow({ where: { slug: "chargers" } })).id;
});

afterAll(async () => {
  await prisma.order.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.cart.deleteMany({
    where: { OR: [{ userId: { in: userIds } }, { anonymousId: { startsWith: run } }] },
  });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.product.deleteMany({ where: { id: { in: productIds } } });
  await prisma.$disconnect();
});

let n = 0;
async function product(stock: number, price = 1000) {
  n++;
  const p = await prisma.product.create({
    data: {
      slug: `${run}-${n}`,
      sku: `${run}-${n}`,
      name: `Test product ${n}`,
      categoryId,
      shortDescription: "test",
      description: "test",
      images: ["/products/charger-1.svg"],
      certifications: [],
      applications: [],
      price,
      mrp: price,
      stock,
      warrantyMonths: 12,
    },
  });
  productIds.push(p.id);
  return p;
}

async function customer(pincode = "400001") {
  n++;
  const u = await prisma.user.create({
    data: { email: `${run}-${n}@test.roy`, name: "Test Buyer", passwordHash: "x" },
  });
  userIds.push(u.id);
  const address = await prisma.address.create({
    data: {
      userId: u.id,
      label: "Home",
      name: u.name,
      phone: "9876543210",
      line1: "1 Test Road",
      city: "Mumbai",
      state: "Maharashtra",
      pincode,
    },
  });
  return { userId: u.id, addressId: address.id, email: u.email };
}

const stockOf = async (id: string) =>
  (await prisma.product.findUniqueOrThrow({ where: { id } })).stock;
const orderOf = async (id: string) => (await getOrder({ id }))!;

async function buy(
  who: Awaited<ReturnType<typeof customer>>,
  productId: string,
  qty = 1,
  method: "UPI" | "COD" = "UPI",
) {
  await addToCart({ userId: who.userId }, productId, qty);
  return placeOrder({ userId: who.userId, addressId: who.addressId, method });
}

describe("cart", () => {
  it("caps quantities at stock (BR-STK)", async () => {
    const who = await customer();
    const p = await product(3);
    const r = await addToCart({ userId: who.userId }, p.id, 10);
    expect(r).toMatchObject({ qty: 3, capped: true });
    expect(await setQty({ userId: who.userId }, p.id, 99)).toEqual({ qty: 3, capped: true });
  });

  it("refuses an out-of-stock product", async () => {
    const p = await product(0);
    await expect(addToCart({ anonymousId: `${run}-oos` }, p.id, 1)).rejects.toThrow(/out of stock/);
  });

  it("merges the guest cart on sign-in, adding quantities up to stock (FR-CRT-05)", async () => {
    const who = await customer();
    const a = await product(5);
    const b = await product(5);
    const anonymousId = `${run}-guest`;
    await addToCart({ anonymousId }, a.id, 4);
    await addToCart({ anonymousId }, b.id, 2);
    await addToCart({ userId: who.userId }, a.id, 3);
    await mergeCarts(anonymousId, who.userId);
    const cart = await findCart({ userId: who.userId });
    expect(Object.fromEntries(cart!.items.map((i) => [i.productId, i.qty]))).toEqual({
      [a.id]: 5,
      [b.id]: 2,
    });
    expect(await findCart({ anonymousId })).toBeNull();
  });
});

describe("place order", () => {
  it("snapshots prices, clears the cart and ignores nothing from the browser", async () => {
    const who = await customer();
    const p = await product(20, 1199);
    const placed = await buy(who, p.id, 12);
    const order = await orderOf(placed.id);
    expect(order).toMatchObject({
      status: "PENDING_PAYMENT",
      subtotal: 14388,
      tierDiscount: 720,
      shippingFee: 0,
      total: 13668,
    });
    expect(order.orderNo).toMatch(/^RE-\d{4}-\d{6}$/);
    expect(order.items[0]).toMatchObject({ qty: 12, unitPrice: 1139, listPrice: 1199 });
    expect((await getCartView({ userId: who.userId })).lines).toHaveLength(0);
    expect(await stockOf(p.id)).toBe(20); // not reduced until payment
  });

  it("COD confirms immediately, reduces stock and notifies", async () => {
    const who = await customer();
    const p = await product(5);
    const placed = await buy(who, p.id, 2, "COD");
    expect(await orderOf(placed.id)).toMatchObject({
      status: "CONFIRMED",
      paymentStatus: "COD_DUE",
    });
    expect(await stockOf(p.id)).toBe(3);
    expect(
      await prisma.notification.count({ where: { userId: who.userId, type: "ORDER_CONFIRMED" } }),
    ).toBe(1);
  });

  it("a double submit creates one order", async () => {
    const who = await customer();
    const p = await product(5);
    await addToCart({ userId: who.userId }, p.id, 1);
    const input = { userId: who.userId, addressId: who.addressId, method: "UPI" as const };
    const results = await Promise.allSettled([placeOrder(input), placeOrder(input)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("AC: two buyers of the last unit: exactly one succeeds", async () => {
    const [a, b] = [await customer(), await customer()];
    const p = await product(1);
    await addToCart({ userId: a.userId }, p.id, 1);
    await addToCart({ userId: b.userId }, p.id, 1);
    const results = await Promise.allSettled(
      [a, b].map((w) => placeOrder({ userId: w.userId, addressId: w.addressId, method: "COD" })),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const failed = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(failed.reason.message).toMatch(/out of stock/);
    expect(await stockOf(p.id)).toBe(0);
  });

  it("AC: with online payment, the second payer of the last unit is told it is gone", async () => {
    const [a, b] = [await customer(), await customer()];
    const p = await product(1);
    const [oa, ob] = [await buy(a, p.id), await buy(b, p.id)];
    const results = await Promise.all([
      completePayment({ orderId: oa.id, userId: a.userId, simulate: "success" }),
      completePayment({ orderId: ob.id, userId: b.userId, simulate: "success" }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const loser = results.find((r) => !r.ok);
    expect(loser && !loser.ok && loser.error).toMatch(/out of stock/);
    expect(await stockOf(p.id)).toBe(0);
    expect(
      await prisma.payment.count({
        where: { orderId: { in: [oa.id, ob.id] }, status: "SUCCESS" },
      }),
    ).toBe(1);
  });

  it("blocks an unserviceable PIN and hazmat to a restricted PIN", async () => {
    const nowhere = await customer("799001");
    const p = await product(5);
    await expect(buy(nowhere, p.id)).rejects.toThrow(/don't deliver/);
    const island = await customer("744101");
    await prisma.product.update({ where: { id: p.id }, data: { isHazmat: true } });
    await expect(buy(island, p.id)).rejects.toThrow(/lithium battery restrictions/);
  });

  it("rejects a payment method the order does not qualify for", async () => {
    const who = await customer();
    const p = await product(5, 20000);
    await expect(buy(who, p.id, 1, "COD")).rejects.toThrow(/not available/);
  });
});

describe("payment", () => {
  it("AC: a failed payment keeps stock, and retry confirms the same order", async () => {
    const who = await customer();
    const p = await product(4);
    const placed = await buy(who, p.id);
    const failed = await completePayment({
      orderId: placed.id,
      userId: who.userId,
      simulate: "failure",
    });
    expect(failed.ok).toBe(false);
    expect((await orderOf(placed.id)).status).toBe("PAYMENT_FAILED");
    expect(await stockOf(p.id)).toBe(4);

    const retried = await completePayment({
      orderId: placed.id,
      userId: who.userId,
      simulate: "success",
    });
    expect(retried).toEqual({ ok: true, orderNo: placed.orderNo });
    expect(await stockOf(p.id)).toBe(3);
    const order = await orderOf(placed.id);
    expect(order.payments.map((x) => x.status)).toEqual(["FAILED", "SUCCESS"]);
  });

  it("cannot be paid twice or by someone else", async () => {
    const who = await customer();
    const other = await customer();
    const p = await product(4);
    const placed = await buy(who, p.id);
    const pay = (userId: string) =>
      completePayment({ orderId: placed.id, userId, simulate: "success" });
    await expect(pay(other.userId)).rejects.toThrow(/not found/);
    const twice = await Promise.allSettled([pay(who.userId), pay(who.userId)]);
    expect(twice.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await stockOf(p.id)).toBe(3);
  });

  it("can switch to cash on delivery from the retry page", async () => {
    const who = await customer();
    const p = await product(4);
    const placed = await buy(who, p.id);
    await completePayment({ orderId: placed.id, userId: who.userId, simulate: "failure" });
    await changePaymentMethod({ orderId: placed.id, userId: who.userId, method: "COD" });
    expect((await orderOf(placed.id)).status).toBe("CONFIRMED");
    expect(await stockOf(p.id)).toBe(3);
  });

  it("auto-cancels a failed order after 24 hours, not before", async () => {
    const who = await customer();
    const p = await product(4);
    const placed = await buy(who, p.id);
    await completePayment({ orderId: placed.id, userId: who.userId, simulate: "failure" });
    await expireFailedOrders(new Date(Date.now() + 23 * 3_600_000));
    expect((await orderOf(placed.id)).status).toBe("PAYMENT_FAILED");
    await expireFailedOrders(new Date(Date.now() + 25 * 3_600_000));
    expect((await orderOf(placed.id)).status).toBe("CANCELLED");
  });
});

describe("cancel, deliver, review, reorder", () => {
  it("cancelling restores stock and coupon usage and records a refund", async () => {
    const who = await customer();
    const p = await product(10, 3000);
    await addToCart({ userId: who.userId }, p.id, 1);
    await applyCoupon({ userId: who.userId }, "green10");
    const placed = await placeOrder({
      userId: who.userId,
      addressId: who.addressId,
      method: "UPI",
    });
    await completePayment({ orderId: placed.id, userId: who.userId, simulate: "success" });
    expect((await orderOf(placed.id)).couponDiscount).toBe(300);
    expect(await stockOf(p.id)).toBe(9);

    // Per-user limit while the redemption stands.
    await addToCart({ userId: who.userId }, p.id, 1);
    await expect(applyCoupon({ userId: who.userId }, "GREEN10")).rejects.toThrow(/already used/);

    await cancelOrder({
      orderId: placed.id,
      reason: "Changed my mind",
      by: { userId: who.userId },
    });
    expect(await stockOf(p.id)).toBe(10);
    const order = await orderOf(placed.id);
    expect(order.paymentStatus).toBe("REFUNDED");
    expect(order.payments.at(-1)!.amount).toBe(-order.total);
    await expect(applyCoupon({ userId: who.userId }, "GREEN10")).resolves.toMatchObject({
      discount: 300,
    });
  });

  it("rejects the expired coupon", async () => {
    const who = await customer();
    await addToCart({ userId: who.userId }, (await product(5)).id, 1);
    await expect(applyCoupon({ userId: who.userId }, "EXPIRED50")).rejects.toThrow(/expired/);
  });

  it("walks to DELIVERED with AWB, invoice, tracking, review and reorder", async () => {
    const who = await customer();
    const p = await product(6, 2000);
    const placed = await buy(who, p.id, 2, "COD");
    expect(await reviewEligibility(who.userId, p.id)).toBe("not-purchased");
    expect(await advanceOrder(placed.id)).toBe("PACKED");
    await expect(
      cancelOrder({ orderId: placed.id, reason: "late", by: { userId: who.userId } }),
    ).rejects.toThrow(/no longer/);
    expect(await simulateDelivery(placed.id)).toBe("DELIVERED");

    const order = await orderOf(placed.id);
    expect(order.paymentStatus).toBe("PAID");
    expect(order.awbNumber).toMatch(/^RE\d{10}$/);
    expect(order.events.map((e) => e.status)).toEqual([
      "PENDING_PAYMENT",
      "CONFIRMED",
      "PACKED",
      "SHIPPED",
      "OUT_FOR_DELIVERY",
      "DELIVERED",
    ]);
    await expect(advanceOrder(placed.id)).rejects.toThrow(/cannot be advanced/);

    const settings = await getSettings();
    const text = JSON.stringify(invoiceLines(order, settings));
    expect(text).toContain("8507");
    expect(text).toContain("IGST"); // Maharashtra is not the home state
    expect(text).not.toContain("CGST");
    const pdf = buildInvoice(order, settings).toString("latin1");
    expect(pdf).toContain(INVOICE_WATERMARK);
    expect(pdf).toContain(order.orderNo);

    expect(await trackOrder(order.orderNo.toLowerCase(), who.email.toUpperCase())).not.toBeNull();
    expect(await trackOrder(order.orderNo, "someone@else.com")).toBeNull();

    await createReview(who.userId, p.id, { rating: 4, title: "Good", body: "Works well for me." });
    expect(await reviewEligibility(who.userId, p.id)).toBe("already-reviewed");
    expect(await prisma.product.findUniqueOrThrow({ where: { id: p.id } })).toMatchObject({
      ratingCount: 1,
    });

    expect(await reorder(placed.id, who.userId)).toEqual({ added: 1, skipped: [] });
    expect((await getCartView({ userId: who.userId })).count).toBe(2);
  });
});

describe("p2 seed data", () => {
  it("has the coupons and the demo customers' orders", async () => {
    expect(await prisma.coupon.count()).toBeGreaterThanOrEqual(4);
    const of = (email: string) =>
      prisma.order.findMany({ where: { user: { email }, id: { startsWith: "seed-order-" } } });
    expect((await of("ravi@demo.roy")).map((o) => o.status)).toEqual(["DELIVERED", "DELIVERED"]);
    expect((await of("priya@demo.roy")).map((o) => o.status)).toEqual(["SHIPPED"]);
    expect(
      await prisma.order.count({ where: { id: { startsWith: "seed-order-" } } }),
    ).toBeGreaterThanOrEqual(33);
  });
});
