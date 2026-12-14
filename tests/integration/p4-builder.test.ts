import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { DEFAULT_SPEC, type PackSpec } from "@/lib/battery-math/pack";
import { prisma } from "@/lib/prisma";
import {
  BuilderError,
  deleteConfig,
  getPricing,
  getSharedConfig,
  listConfigs,
  loadBuilder,
  saveCell,
  saveConfig,
  updatePricing,
} from "@/server/builder";
import {
  addPackToCart,
  findCart,
  getCartView,
  mergeCarts,
  removeItem,
  setQty,
} from "@/server/cart";
import { reorder } from "@/server/orders/reorder";
import {
  cancelOrder,
  changePaymentMethod,
  completePayment,
  getOrder,
  placeOrder,
} from "@/server/orders/service";

// Needs a migrated and seeded database: `pnpm db:migrate && pnpm db:seed`.
// Uses its own users and cell options, which are removed afterwards.
const run = `it${Date.now()}`;
const userIds: string[] = [];
const anonymousIds: string[] = [];

/** The acceptance-criteria pack; ₹41,680 at the seed prices. */
const SPEC: PackSpec = { ...DEFAULT_SPEC, targetA: 40, bmsA: 40, connector: "XT90" };
const PRICE = 41_680;

let n = 0;
async function customer() {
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
      pincode: "400001",
    },
  });
  return { userId: u.id, addressId: address.id };
}

const guest = () => {
  const anonymousId = `${run}-guest-${++n}`;
  anonymousIds.push(anonymousId);
  return { anonymousId };
};

const cellInput = (code: string, costRupees: number) => ({
  code,
  name: "Test cell",
  chemistry: "NMC" as const,
  prismatic: false,
  nominalV: 3.6,
  capacityAh: 5,
  maxA: 15,
  weightG: 70,
  costRupees,
  widthMm: 21,
  depthMm: 21,
  heightMm: 70,
  isActive: true,
});
const testCell = `${run}-cell`;

afterAll(async () => {
  await prisma.order.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.cart.deleteMany({
    where: { OR: [{ userId: { in: userIds } }, { anonymousId: { in: anonymousIds } }] },
  });
  await prisma.packConfig.deleteMany({
    where: { OR: [{ userId: { in: userIds } }, { userId: null, orderItems: { none: {} } }] },
  });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.builderCellOption.deleteMany({
    where: { code: testCell, configs: { none: {} } },
  });
  await prisma.$disconnect();
});

describe("p4: seed", () => {
  it("offers the six cells of SPEC §6.3 and Ravi's saved pack", async () => {
    const { cells, pricing } = await loadBuilder();
    expect(cells.filter((c) => !c.code.startsWith("it"))).toHaveLength(6);
    expect(pricing.marginPct).toBe(20);
    const ravi = await prisma.user.findUniqueOrThrow({ where: { email: "ravi@demo.roy" } });
    expect((await listConfigs(ravi.id)).length).toBeGreaterThanOrEqual(1);
    expect(await getSharedConfig("RAV48EBK")).not.toBeNull();
  });
});

describe("p4: server-side pricing (FR-PB AC)", () => {
  it("ignores a price sent by the browser, at add-to-cart and at checkout", async () => {
    const buyer = await customer();
    const tampered = { ...SPEC, unitPrice: 1, price: 1, lineTotal: 1 };
    await addPackToCart({ userId: buyer.userId }, tampered, 1);

    const view = await getCartView({ userId: buyer.userId });
    expect(view.lines[0]).toMatchObject({
      name: "Custom pack 46.8 V 30 Ah NMC (13S6P)",
      unitPrice: PRICE,
      lineTotal: PRICE,
      builtToOrder: true,
      isHazmat: true,
      productId: null,
    });
    expect(view.totals.total).toBe(PRICE); // free shipping, no hazmat fee

    const placed = await placeOrder({ ...buyer, method: "UPI" });
    const order = (await getOrder({ id: placed.id }))!;
    expect(order.total).toBe(PRICE);
    expect(order.items[0]).toMatchObject({
      productId: null,
      sku: "RE-PACK-13S6P",
      unitPrice: PRICE,
      gstRatePct: 18,
    });
    expect(order.items[0]!.packConfigId).toBeTruthy();
    expect((order.items[0]!.snapshot as { configuration: string }).configuration).toBe(
      "21700 NMC 5000 mAh · 40 A Standard BMS · ABS enclosure · XT90",
    );
    // Seven working days of build time on top of delivery.
    const days = (order.estimatedDelivery.getTime() - order.createdAt.getTime()) / 86_400_000;
    expect(days).toBeGreaterThanOrEqual(8);
  });

  it("recalculates when cell costs change between adding and ordering", async () => {
    const admin = await customer();
    const buyer = await customer();
    await saveCell(admin.userId, cellInput(testCell, 320));
    const row = await prisma.builderCellOption.findUniqueOrThrow({ where: { code: testCell } });
    await addPackToCart({ userId: buyer.userId }, { ...SPEC, cell: testCell }, 1);
    expect((await getCartView({ userId: buyer.userId })).totals.total).toBe(PRICE);

    await saveCell(admin.userId, cellInput(testCell, 420), row.id);
    const raised = (await getCartView({ userId: buyer.userId })).totals.total;
    expect(raised).toBeGreaterThan(PRICE);
    const placed = await placeOrder({ ...buyer, method: "UPI" });
    expect((await getOrder({ id: placed.id }))!.total).toBe(raised);

    // A later price change leaves the placed order alone.
    await saveCell(admin.userId, cellInput(testCell, 500), row.id);
    expect((await getOrder({ id: placed.id }))!.total).toBe(raised);

    const log = await prisma.auditLog.findMany({ where: { actorId: admin.userId } });
    expect(log.map((l) => l.action).sort()).toEqual(["CREATE", "UPDATE", "UPDATE"]);
  });

  it("blocks checkout once a cell is withdrawn", async () => {
    const admin = await customer();
    const buyer = await customer();
    const row = await prisma.builderCellOption.findUniqueOrThrow({ where: { code: testCell } });
    await saveCell(admin.userId, cellInput(testCell, 320), row.id);
    await addPackToCart({ userId: buyer.userId }, { ...SPEC, cell: testCell }, 1);
    await saveCell(admin.userId, { ...cellInput(testCell, 320), isActive: false }, row.id);

    expect((await getCartView({ userId: buyer.userId })).hasIssues).toBe(true);
    await expect(placeOrder({ ...buyer, method: "UPI" })).rejects.toThrow(/no longer be built/);
    await expect(
      addPackToCart({ userId: buyer.userId }, { ...SPEC, cell: testCell }, 1),
    ).rejects.toThrow(/no longer offered/);
  });
});

describe("p4: cart and orders", () => {
  it("refuses configurations that cannot be sold", async () => {
    const owner = guest();
    await expect(addPackToCart(owner, { ...SPEC, series: 24 }, 1)).rejects.toThrow(
      /custom engineering/i,
    );
    await expect(addPackToCart(owner, { ...SPEC, parallel: 1 }, 1)).rejects.toThrow(
      /more parallel cells/i,
    );
    await expect(addPackToCart(owner, { cell: "x" }, 1)).rejects.toThrow(/not valid/);
    await expect(addPackToCart(owner, SPEC, 0)).rejects.toThrow(/at least 1/);
  });

  it("merges identical packs, keeps different ones apart and cleans up on removal", async () => {
    const owner = guest();
    await addPackToCart(owner, SPEC, 1);
    await addPackToCart(owner, SPEC, 1);
    await addPackToCart(owner, { ...SPEC, bmsType: "SMART_BT" }, 1);
    let view = await getCartView(owner);
    expect(view.lines.map((l) => l.qty)).toEqual([2, 1]);
    // No quantity discount on custom packs (BR-PRC-3).
    await setQty(owner, view.lines[0]!.key, 12);
    view = await getCartView(owner);
    expect(view.lines[0]).toMatchObject({ qty: 12, unitPrice: PRICE, tierPct: 0 });

    const key = view.lines[0]!.key;
    await removeItem(owner, key);
    expect((await getCartView(owner)).lines).toHaveLength(1);
    expect(await prisma.packConfig.findUnique({ where: { id: key } })).toBeNull();
  });

  it("carries a guest's pack into the account", async () => {
    const owner = guest();
    const buyer = await customer();
    await addPackToCart(owner, SPEC, 2);
    await mergeCarts(owner.anonymousId, buyer.userId);
    expect((await findCart({ userId: buyer.userId }))!.items).toHaveLength(1);
    expect((await getCartView({ userId: buyer.userId })).count).toBe(2);
  });

  it("has no Cash on Delivery, even by changing method", async () => {
    const buyer = await customer();
    // A cheap pack (12.8 V 18 Ah), under the ₹10,000 COD limit.
    const small = {
      ...SPEC,
      cell: "32700-lfp-6000",
      series: 4,
      parallel: 3,
      casing: "HEAT_SHRINK" as const,
    };
    await addPackToCart({ userId: buyer.userId }, small, 1);
    expect((await getCartView({ userId: buyer.userId })).totals.total).toBeLessThan(10_000);
    await expect(placeOrder({ ...buyer, method: "COD" })).rejects.toThrow(/not available/);
    const placed = await placeOrder({ ...buyer, method: "UPI" });
    await expect(
      changePaymentMethod({ orderId: placed.id, userId: buyer.userId, method: "COD" }),
    ).rejects.toThrow(/not available/);
  });

  it("pays, cancels and reorders a pack without touching product stock", async () => {
    const buyer = await customer();
    await addPackToCart({ userId: buyer.userId }, SPEC, 1);
    const placed = await placeOrder({ ...buyer, method: "UPI" });
    const paid = await completePayment({
      orderId: placed.id,
      userId: buyer.userId,
      simulate: "success",
    });
    expect(paid.ok).toBe(true);
    await cancelOrder({ orderId: placed.id, reason: "test", by: { userId: buyer.userId } });
    expect(await reorder(placed.id, buyer.userId)).toEqual({ added: 1, skipped: [] });
    expect((await getCartView({ userId: buyer.userId })).totals.total).toBe(PRICE);
  });
});

describe("p4: save and share", () => {
  it("saves once, shares by an 8-character code and deletes only for the owner", async () => {
    const owner = await customer();
    const other = await customer();
    const first = await saveConfig(owner.userId, SPEC);
    expect(first.shareCode).toMatch(/^[0-9A-Z]{8}$/);
    expect(await saveConfig(owner.userId, SPEC)).toEqual({ ...first, created: false });

    const shared = (await getSharedConfig(first.shareCode))!;
    expect(shared).toMatchObject({ series: 13, parallel: 6, bmsA: 40, connector: "XT90" });
    await deleteConfig(other.userId, shared.id);
    expect(await listConfigs(owner.userId)).toHaveLength(1);
    await deleteConfig(owner.userId, shared.id);
    expect(await getSharedConfig(first.shareCode)).toBeNull();
  });

  it("saves a non-standard design but never an impossible one", async () => {
    const owner = await customer();
    await expect(saveConfig(owner.userId, { ...SPEC, series: 24 })).resolves.toBeTruthy();
    await expect(saveConfig(owner.userId, { ...SPEC, parallel: 1 })).rejects.toThrow(BuilderError);
  });

  it("does not expose cart snapshots by share code", async () => {
    const owner = guest();
    await addPackToCart(owner, SPEC, 1);
    const item = (await findCart(owner))!.items[0]!;
    expect(await getSharedConfig(item.packConfig!.shareCode)).toBeNull();
  });

  it("validates the admin's price inputs", async () => {
    const admin = await customer();
    const pricing = await getPricing();
    await expect(updatePricing(admin.userId, { ...pricing, marginPct: -1 })).rejects.toThrow(
      BuilderError,
    );
    await expect(updatePricing(admin.userId, { ...pricing, bmsBase: Number.NaN })).rejects.toThrow(
      BuilderError,
    );
    await updatePricing(admin.userId, pricing); // unchanged values are accepted
    expect(await getPricing()).toEqual(pricing);
  });
});
