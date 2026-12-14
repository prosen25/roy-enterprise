/**
 * P2 seed (SPEC §1.3, §4.4, §9.2): coupons, Ravi's two delivered orders, Priya's shipped order and
 * about 30 historical orders for the P5 dashboard. Seed orders use numbers below 1000, stable ids
 * and are created only once; they do not change product stock.
 */
import type { OrderStatus, PaymentMethod, PrismaClient } from "@prisma/client";
import { estimateDelivery } from "../../src/lib/catalog/delivery";
import { formatOrderNo } from "../../src/lib/orders/format";
import { priceCart, type StoreSettings } from "../../src/lib/orders/pricing";

const DAY = 86_400_000;

const settings: StoreSettings = {
  flatShippingFee: 149,
  hazmatFee: 99,
  freeShippingThreshold: 5000,
  codLimit: 10000,
  companyState: "West Bengal",
  defaultGstRatePct: 18,
};

const coupon = (
  code: string,
  type: "PERCENT" | "FLAT",
  value: number,
  extra: Partial<{
    maxDiscount: number;
    minOrder: number;
    firstOrderOnly: boolean;
    categorySlug: string;
    validTo: Date;
  }> = {},
) => ({
  code,
  type,
  value,
  maxDiscount: null,
  minOrder: null,
  firstOrderOnly: false,
  categorySlug: null,
  validFrom: new Date("2025-01-01"),
  validTo: new Date("2030-12-31"),
  ...extra,
});

export const COUPONS = [
  coupon("GREEN10", "PERCENT", 10, { maxDiscount: 1000, minOrder: 2000 }),
  coupon("WELCOME200", "FLAT", 200, { minOrder: 1500, firstOrderOnly: true }),
  coupon("DIYDAY15", "PERCENT", 15, { maxDiscount: 500, categorySlug: "accessories-diy" }),
  coupon("EXPIRED50", "FLAT", 50, { validTo: new Date("2025-12-31") }),
];

const ADDRESSES = [
  {
    email: "ravi@demo.roy",
    label: "Home",
    name: "Ravi Kumar",
    phone: "9876543210",
    line1: "14 Lake View Road",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400001",
  },
  {
    email: "priya@demo.roy",
    label: "Home",
    name: "Priya Sen",
    phone: "9830012345",
    line1: "22 Park Street",
    city: "Kolkata",
    state: "West Bengal",
    pincode: "700001",
  },
];

type SeedOrder = {
  n: number;
  email: string;
  daysAgo: number;
  status: OrderStatus;
  method: PaymentMethod;
  items: [sku: string, qty: number][];
};

export async function seedP2(prisma: PrismaClient) {
  for (const c of COUPONS) {
    await prisma.coupon.upsert({ where: { code: c.code }, update: c, create: c });
  }

  const addressOf = new Map<string, (typeof ADDRESSES)[number]>();
  for (const a of ADDRESSES) {
    const { email, ...data } = a;
    addressOf.set(email, a);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    if (!(await prisma.address.findFirst({ where: { userId: user.id } })))
      await prisma.address.create({ data: { ...data, userId: user.id, isDefault: true } });
  }

  const products = await prisma.product.findMany({
    where: { isActive: true, priceOnRequest: false },
    include: { category: true, priceTiers: true },
    orderBy: { sku: "asc" },
  });
  const bySku = new Map(products.map((p) => [p.sku, p]));
  const pick = (category: string, i: number) => {
    const list = products.filter((p) => p.category.slug === category);
    return list[i % list.length]!.sku;
  };

  const orders: SeedOrder[] = [
    {
      n: 1,
      email: "ravi@demo.roy",
      daysAgo: 45,
      status: "DELIVERED",
      method: "UPI",
      items: [[pick("ev-battery-packs", 4), 1]],
    },
    {
      n: 2,
      email: "ravi@demo.roy",
      daysAgo: 20,
      status: "DELIVERED",
      method: "CARD",
      items: [
        [pick("chargers", 1), 1],
        [pick("accessories-diy", 0), 1],
      ],
    },
    {
      n: 3,
      email: "priya@demo.roy",
      daysAgo: 3,
      status: "SHIPPED",
      method: "NETBANKING",
      items: [[pick("energy-storage", 0), 1]],
    },
  ];
  // Historical orders from the seeded reviewer accounts, spread over the last 30 days.
  const categories = [
    "chargers",
    "li-ion-cells",
    "bms-electronics",
    "accessories-diy",
    "ev-battery-packs",
    "energy-storage",
  ];
  const statuses: OrderStatus[] = ["DELIVERED", "DELIVERED", "DELIVERED", "CONFIRMED", "CANCELLED"];
  for (let i = 0; i < 30; i++) {
    const daysAgo = 29 - i;
    orders.push({
      n: 10 + i,
      email: `reviewer${(i % 8) + 1}@seed.roy`,
      daysAgo,
      // Recent orders cannot have been delivered yet.
      status: daysAgo < 5 ? "CONFIRMED" : statuses[i % statuses.length]!,
      method: (["UPI", "CARD", "NETBANKING", "WALLET"] as const)[i % 4]!,
      items: [[pick(categories[i % categories.length]!, i), 1 + (i % 3 === 0 ? 1 : 0)]],
    });
  }

  let created = 0;
  for (const o of orders) {
    const id = `seed-order-${String(o.n).padStart(3, "0")}`;
    if (await prisma.order.findUnique({ where: { id } })) continue;
    const user = await prisma.user.findUniqueOrThrow({ where: { email: o.email } });
    const a = addressOf.get(o.email) ?? { ...ADDRESSES[0]!, name: user.name };
    const lines = o.items.map(([sku, qty]) => ({ p: bySku.get(sku)!, qty }));
    const priced = priceCart(
      lines.map(({ p, qty }) => ({
        productId: p.id,
        qty,
        price: p.price,
        tiers: p.priceTiers,
        categorySlug: p.category.slug,
        gstRatePct: p.category.gstRatePct,
        isHazmat: p.isHazmat,
      })),
      settings,
    );
    const placed = new Date(Date.now() - o.daysAgo * DAY);
    const path: OrderStatus[] = ["PENDING_PAYMENT", "CONFIRMED"];
    if (o.status === "SHIPPED" || o.status === "DELIVERED") path.push("PACKED", "SHIPPED");
    if (o.status === "DELIVERED") path.push("OUT_FOR_DELIVERY", "DELIVERED");
    if (o.status === "CANCELLED") path.push("CANCELLED");
    // Steps a few hours apart, never in the future.
    const at = (i: number) => new Date(Math.min(placed.getTime() + i * 8 * 3_600_000, Date.now()));
    const cancelled = o.status === "CANCELLED";
    const shipped = path.includes("SHIPPED");

    await prisma.order.create({
      data: {
        id,
        orderNo: formatOrderNo(placed, o.n),
        userId: user.id,
        status: o.status,
        paymentStatus: cancelled ? "REFUNDED" : "PAID",
        paymentMethod: o.method,
        shippingAddress: {
          name: a.name,
          phone: a.phone,
          line1: a.line1,
          city: a.city,
          state: a.state,
          pincode: a.pincode,
        },
        subtotal: priced.subtotal,
        tierDiscount: priced.tierDiscount,
        couponDiscount: 0,
        shippingFee: priced.shippingFee,
        hazmatFee: priced.hazmatFee,
        total: priced.total,
        taxablePaise: priced.taxablePaise,
        gstPaise: priced.gstPaise,
        stockHeld: !cancelled,
        cancelReason: cancelled ? "Ordered by mistake" : null,
        courierName: shipped ? "RoyExpress (simulated)" : null,
        awbNumber: shipped ? `RE${String(1_000_000_000 + o.n)}` : null,
        estimatedDelivery: estimateDelivery(placed, 4),
        confirmedAt: at(1),
        deliveredAt: o.status === "DELIVERED" ? at(path.length - 1) : null,
        createdAt: placed,
        items: {
          create: priced.lines.map((l, i) => {
            const p = lines[i]!.p;
            return {
              productId: p.id,
              name: p.name,
              sku: p.sku,
              qty: l.qty,
              listPrice: l.price,
              unitPrice: l.unitPrice,
              lineTotal: l.lineTotal,
              gstRatePct: l.gstRatePct,
              snapshot: {
                image: p.images[0] ?? null,
                isHazmat: p.isHazmat,
                warrantyMonths: p.warrantyMonths,
                tierPct: l.tierPct,
              },
            };
          }),
        },
        events: { create: path.map((status, i) => ({ status, createdAt: at(i) })) },
        payments: {
          create: [
            {
              method: o.method,
              amount: priced.total,
              status: "SUCCESS" as const,
              mockRef: `PAY-SEED${String(o.n).padStart(4, "0")}`,
              createdAt: at(1),
            },
            ...(cancelled
              ? [
                  {
                    method: o.method,
                    amount: -priced.total,
                    status: "SUCCESS" as const,
                    mockRef: `PAY-SEEDR${String(o.n).padStart(3, "0")}`,
                    createdAt: at(2),
                  },
                ]
              : []),
          ],
        },
      },
    });
    created++;
  }
  return { coupons: COUPONS.length, orders: orders.length, created };
}
