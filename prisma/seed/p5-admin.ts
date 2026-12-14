/** P5 seed: a few enquiries, audit-log samples and Ravi waiting for an out-of-stock product. */
import type { EnquiryStatus, EnquiryType, PrismaClient } from "@prisma/client";

const DAY = 86_400_000;

const ENQUIRIES: {
  id: string;
  type: EnquiryType;
  status: EnquiryStatus;
  name: string;
  email: string;
  company?: string;
  message: string;
}[] = [
  {
    id: "seed-enq-1",
    type: "CONTACT",
    status: "NEW",
    name: "Anil Mehta",
    email: "anil@example.com",
    message: "Do you supply 72 V packs for e-rickshaw fleets?",
  },
  {
    id: "seed-enq-2",
    type: "DEALER",
    status: "IN_PROGRESS",
    name: "Farah Khan",
    email: "farah@example.com",
    company: "Khan Solar",
    message: "We would like to become a dealer in Pune.",
  },
  {
    id: "seed-enq-3",
    type: "CALLBACK",
    status: "CLOSED",
    name: "Joseph D'Souza",
    email: "joseph@example.com",
    message: "Please call about an inverter battery.",
  },
];

const AUDIT = [
  {
    id: "seed-audit-1",
    entity: "Setting",
    entityId: "store",
    before: { freeShippingThreshold: 4000 },
    after: { freeShippingThreshold: 5000 },
  },
  {
    id: "seed-audit-2",
    entity: "Enquiry",
    entityId: "seed-enq-2",
    before: { status: "NEW" },
    after: { status: "IN_PROGRESS" },
  },
];

export async function seedP5(prisma: PrismaClient) {
  for (const [i, { id, ...data }] of ENQUIRIES.entries()) {
    await prisma.enquiry.upsert({
      where: { id },
      update: data,
      create: { id, ...data, createdAt: new Date(Date.now() - (i + 1) * DAY) },
    });
  }

  const admin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@demo.roy" } });
  for (const [i, entry] of AUDIT.entries()) {
    await prisma.auditLog.upsert({
      where: { id: entry.id },
      update: {},
      create: {
        ...entry,
        actorId: admin.id,
        action: "UPDATE",
        createdAt: new Date(Date.now() - (i + 2) * DAY),
      },
    });
  }

  // For the demo: restock this product and Ravi is told.
  const ravi = await prisma.user.findUniqueOrThrow({ where: { email: "ravi@demo.roy" } });
  const product = await prisma.product.findFirst({
    where: { stock: 0, isActive: true, priceOnRequest: false },
    orderBy: { sku: "asc" },
  });
  if (product) {
    await prisma.stockAlert.upsert({
      where: { userId_productId: { userId: ravi.id, productId: product.id } },
      update: { notifiedAt: null },
      create: { userId: ravi.id, productId: product.id },
    });
  }
  return { enquiries: ENQUIRIES.length, alert: product?.name ?? "no product" };
}
