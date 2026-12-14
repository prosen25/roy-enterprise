import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getDashboard } from "@/server/admin/dashboard";
import { imageLibrary } from "@/server/admin/images";
import { saveProduct, setActive, setStock } from "@/server/admin/products";
import {
  deleteCategory,
  deleteCoupon,
  saveCategory,
  saveCoupon,
  saveSettings,
  setEnquiryStatus,
  setReviewHidden,
} from "@/server/admin/store";
import { addToCart, applyCoupon, getCartView } from "@/server/cart";
import {
  cancelOrder,
  completePayment,
  getOrder,
  markBankTransferPaid,
  placeOrder,
} from "@/server/orders/service";
import { getSettings } from "@/server/settings";

// Needs a migrated and seeded database. Everything it creates is removed afterwards.
const run = `it${Date.now()}`;
const userIds: string[] = [];
const productIds: string[] = [];
const couponIds: string[] = [];
let categoryId = "";
let admin = "";
let n = 0;

async function user(role: "CUSTOMER" | "ADMIN" = "CUSTOMER") {
  n++;
  const u = await prisma.user.create({
    data: { email: `${run}-${n}@test.roy`, name: "Test", passwordHash: "x", role },
  });
  userIds.push(u.id);
  return u.id;
}

async function buyer() {
  const userId = await user();
  const address = await prisma.address.create({
    data: {
      userId,
      label: "Home",
      name: "Test",
      phone: "9876543210",
      line1: "1 Test Road",
      city: "Mumbai",
      state: "Maharashtra",
      pincode: "400001",
    },
  });
  return { userId, addressId: address.id };
}

const input = (over: object = {}) => ({
  name: `${run} product ${++n}`,
  sku: `${run}-${n}`,
  categoryId,
  variantGroup: "",
  applications: ["SOLAR"],
  shortDescription: "test",
  description: "test",
  images: ["/products/charger-1.svg"],
  documents: [],
  price: 1000,
  mrp: 1200,
  priceOnRequest: false,
  stock: 10,
  lowStockThreshold: 5,
  warrantyMonths: 12,
  isFeatured: false,
  isNew: false,
  isHazmat: false,
  serialized: false,
  isActive: true,
  chemistry: "LFP",
  cellFormat: null,
  nominalVoltage: 12.8,
  capacityAh: 10,
  energyWh: null,
  configuration: "",
  seriesCount: null,
  contDischargeA: null,
  peakDischargeA: null,
  cycleLife: null,
  weightKg: null,
  lengthMm: null,
  widthMm: null,
  heightMm: null,
  connector: "",
  bmsIncluded: null,
  bmsType: null,
  tempMinC: null,
  tempMaxC: null,
  certifications: [],
  chargerOutputV: null,
  chargerCurrentA: null,
  controllerMaxA: null,
  motorPowerW: null,
  tiers: [{ minQty: 10, discountPct: 5 }],
  ...over,
});

async function product(over: object = {}) {
  const data = input(over);
  const saved = await saveProduct(admin, data);
  productIds.push(saved.id);
  return { ...saved, data };
}

const alertsSent = (userId: string) =>
  prisma.notification.count({ where: { userId, type: "BACK_IN_STOCK" } });
const logOf = (entityId: string) =>
  prisma.auditLog.findMany({ where: { entityId }, orderBy: { createdAt: "asc" } });

beforeAll(async () => {
  categoryId = (await prisma.category.findUniqueOrThrow({ where: { slug: "chargers" } })).id;
  admin = await user("ADMIN");
});

afterAll(async () => {
  await prisma.order.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
  await prisma.cart.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.product.deleteMany({ where: { id: { in: productIds } } });
  await prisma.coupon.deleteMany({ where: { id: { in: couponIds } } });
  await prisma.category.deleteMany({ where: { slug: { startsWith: run } } });
  await prisma.enquiry.deleteMany({ where: { name: run } });
  await prisma.$disconnect();
});

describe("p5: products", () => {
  it("writes an audit entry with before and after on every save", async () => {
    const p = await product();
    const documents = [{ label: "Datasheet (PDF)", path: `/documents/${p.slug}/datasheet` }];
    // The first save adds the datasheet; the editor sends it back on the next one.
    await saveProduct(admin, { ...p.data, documents, price: 900 }, p.id);

    const row = await prisma.product.findUniqueOrThrow({
      where: { id: p.id },
      include: { priceTiers: true },
    });
    expect(row).toMatchObject({ slug: p.slug, price: 900, energyWh: 128 });
    expect(row.priceTiers).toHaveLength(1);
    expect(row.documents).toEqual(documents);

    const log = await logOf(p.id);
    expect(log.map((l) => l.action)).toEqual(["CREATE", "UPDATE"]);
    expect(log[1]!.before).toMatchObject({ price: 1000, tiers: ["10+: 5%"] });
    expect(log[1]!.after).toMatchObject({ price: 900 });
  });

  it("rejects a duplicate SKU and keeps slugs unique", async () => {
    const p = await product();
    await expect(saveProduct(admin, input({ sku: p.data.sku }))).rejects.toThrow(/SKU/);
    const twin = await product({ name: p.data.name });
    expect(twin.slug).toBe(`${p.slug}-2`);
  });

  it("deactivates in bulk", async () => {
    const ids = [(await product()).id, (await product()).id];
    expect(await setActive(admin, ids, false)).toBe(2);
    expect(await setActive(admin, ids, false)).toBe(0);
    expect(await prisma.product.count({ where: { id: { in: ids }, isActive: true } })).toBe(0);
  });

  it("has an image library to pick from", async () => {
    expect(await imageLibrary()).toContain("/products/charger-1.svg");
  });
});

describe("p5: back-in-stock notifications (BR-STK)", () => {
  it("tells each waiting customer once", async () => {
    const p = await product({ stock: 0 });
    const userId = await user();
    await prisma.stockAlert.create({ data: { userId, productId: p.id } });

    expect(await setStock(admin, p.id, 5)).toBe(1);
    expect(await setStock(admin, p.id, 0)).toBe(0);
    expect(await setStock(admin, p.id, 3)).toBe(0);
    expect(await alertsSent(userId)).toBe(1);
    await expect(setStock(admin, p.id, -1)).rejects.toThrow(/whole number/);
  });

  it("waits while the product is inactive", async () => {
    const p = await product({ stock: 0, isActive: false });
    const userId = await user();
    await prisma.stockAlert.create({ data: { userId, productId: p.id } });
    await setStock(admin, p.id, 5);
    expect(await alertsSent(userId)).toBe(0);
    await setActive(admin, [p.id], true);
    expect(await alertsSent(userId)).toBe(1);
  });

  it("also fires when a cancelled order returns the last unit", async () => {
    const p = await product({ stock: 1 });
    const shopper = await buyer();
    await addToCart({ userId: shopper.userId }, p.id, 1);
    const placed = await placeOrder({ ...shopper, method: "UPI" });
    await completePayment({ orderId: placed.id, userId: shopper.userId, simulate: "success" });

    const waiting = await user();
    await prisma.stockAlert.create({ data: { userId: waiting, productId: p.id } });
    await cancelOrder({ orderId: placed.id, reason: "test", by: "ADMIN" });
    expect(await alertsSent(waiting)).toBe(1);
  });
});

describe("p5: settings", () => {
  it("changes the next cart total", async () => {
    const before = await getSettings();
    const gst = Object.fromEntries(
      (await prisma.category.findMany()).map((c) => [c.id, c.gstRatePct]),
    );
    const settings = { ...before, categoryGst: gst };
    const p = await product();
    const userId = await user();
    await addToCart({ userId }, p.id, 1);
    try {
      expect((await getCartView({ userId })).totals.shippingFee).toBe(before.flatShippingFee);
      await saveSettings(admin, { ...settings, freeShippingThreshold: 500 });
      expect((await getCartView({ userId })).totals).toMatchObject({ shippingFee: 0, total: 1000 });
    } finally {
      await saveSettings(admin, settings);
    }
    expect(await getSettings()).toEqual(before);
    await expect(saveSettings(admin, { ...settings, codLimit: -1 })).rejects.toThrow(/codLimit/);
    const log = await prisma.auditLog.findMany({ where: { actorId: admin, entity: "Setting" } });
    expect(log.length).toBeGreaterThanOrEqual(2);
  });
});

describe("p5: categories, coupons, reviews and enquiries", () => {
  it("creates a category, keeps its slug and deletes it only when empty", async () => {
    const data = {
      slug: `${run}-cat`,
      name: "Test category",
      description: "test",
      icon: "Box",
      sortOrder: 50,
      gstRatePct: 18,
      isActive: false,
    };
    const c = await saveCategory(admin, data);
    const renamed = await saveCategory(admin, { ...data, slug: "other", name: "Renamed" }, c.id);
    expect(renamed).toMatchObject({ slug: data.slug, name: "Renamed" });
    await expect(deleteCategory(admin, categoryId)).rejects.toThrow(/products first/);
    await deleteCategory(admin, c.id);
    expect(await prisma.category.findUnique({ where: { id: c.id } })).toBeNull();
  });

  it("creates a coupon that works, and will not delete a used one", async () => {
    const code = `T${Date.now()}`;
    const data = {
      code,
      type: "FLAT" as const,
      value: 100,
      maxDiscount: null,
      minOrder: null,
      validFrom: "2025-01-01",
      validTo: "2030-12-31",
      usageLimit: null,
      perUserLimit: 1,
      isActive: true,
      b2bOnly: false,
      firstOrderOnly: false,
      categorySlug: null,
    };
    const coupon = await saveCoupon(admin, data);
    couponIds.push(coupon.id);
    await expect(saveCoupon(admin, data)).rejects.toThrow(/already exists/);

    const p = await product();
    const shopper = await buyer();
    await addToCart({ userId: shopper.userId }, p.id, 1);
    expect(await applyCoupon({ userId: shopper.userId }, code)).toMatchObject({ discount: 100 });
    await placeOrder({ ...shopper, method: "UPI" });
    await expect(deleteCoupon(admin, coupon.id)).rejects.toThrow(/inactive/);
  });

  it("removes a hidden review from the rating", async () => {
    const p = await product();
    const userId = await user();
    const review = await prisma.review.create({
      data: { productId: p.id, userId, rating: 4, title: "t", body: "b" },
    });
    await setReviewHidden(admin, review.id, true);
    await setReviewHidden(admin, review.id, false);
    let row = await prisma.product.findUniqueOrThrow({ where: { id: p.id } });
    expect([Number(row.ratingAvg), row.ratingCount]).toEqual([4, 1]);
    await setReviewHidden(admin, review.id, true);
    row = await prisma.product.findUniqueOrThrow({ where: { id: p.id } });
    expect([Number(row.ratingAvg), row.ratingCount]).toEqual([0, 0]);
    expect((await logOf(review.id)).map((l) => l.action)).toEqual(["HIDE", "SHOW", "HIDE"]);
  });

  it("moves an enquiry along", async () => {
    const e = await prisma.enquiry.create({
      data: { name: run, email: "e@test.roy", message: "hello" },
    });
    await setEnquiryStatus(admin, e.id, "CLOSED");
    await expect(setEnquiryStatus(admin, e.id, "BOGUS")).rejects.toThrow();
    expect((await prisma.enquiry.findUniqueOrThrow({ where: { id: e.id } })).status).toBe("CLOSED");
  });
});

describe("p5: orders and dashboard", () => {
  it("only an admin can confirm a bank transfer", async () => {
    const p = await product({ stock: 2 });
    const shopper = await buyer();
    await addToCart({ userId: shopper.userId }, p.id, 1);
    const placed = await placeOrder({ ...shopper, method: "UPI" });
    await expect(markBankTransferPaid(placed.id, admin)).rejects.toThrow(/not waiting/);
    // Business accounts choose bank transfer from P6.
    await prisma.order.update({
      where: { id: placed.id },
      data: { paymentMethod: "BANK_TRANSFER" },
    });
    await expect(
      completePayment({ orderId: placed.id, userId: shopper.userId, simulate: "success" }),
    ).rejects.toThrow(/not awaiting payment/);
    expect((await getDashboard()).bankTransfers).toBeGreaterThanOrEqual(1);

    await markBankTransferPaid(placed.id, admin);
    const order = (await getOrder({ id: placed.id }))!;
    expect(order).toMatchObject({ status: "CONFIRMED", paymentStatus: "PAID" });
    expect((await logOf(placed.id)).map((l) => l.action)).toEqual(["MARK_PAID"]);
  });

  it("summarises the store", async () => {
    const d = await getDashboard();
    expect(d.series).toHaveLength(30);
    expect(d.revenue30).toBeGreaterThanOrEqual(d.revenue7);
    expect(d.top.length).toBeLessThanOrEqual(5);
    expect(d.statuses.reduce((s, x) => s + x.count, 0)).toBeGreaterThan(0);
  });
});
