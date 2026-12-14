/**
 * Categories, coupons, reviews, enquiries and settings (SPEC §7.9). Every change is audited.
 * No Next.js imports, so it can be integration-tested.
 */
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { istDayStart } from "@/lib/admin/metrics";
import { AdminError, transaction, writeAudit } from "@/server/admin/audit";
import { firstIssue } from "@/server/admin/products";
import { updateRating } from "@/server/reviews";
import { getSettings } from "@/server/settings";
import { notifyBackInStock } from "@/server/stock";

const int = (min: number, max: number) => z.number().int().min(min).max(max);
const rupees = int(0, 10_000_000);

function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const r = schema.safeParse(input);
  if (!r.success) throw new AdminError(firstIssue(r.error));
  return r.data;
}

const clash = (e: unknown, message: string): never => {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
    throw new AdminError(message);
  throw e;
};

// ───────── Categories

export const categorySchema = z.object({
  slug: z
    .string()
    .trim()
    .max(60)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lower-case letters, digits and hyphens."),
  name: z.string().trim().min(2, "Enter a name.").max(60),
  description: z.string().trim().min(2, "Enter a description.").max(300),
  icon: z.string().trim().max(40),
  sortOrder: int(0, 999),
  gstRatePct: int(0, 50),
  isActive: z.boolean(),
});

export async function saveCategory(actorId: string, input: unknown, id?: string) {
  const data = parse(categorySchema, input);
  try {
    return await transaction(async (tx) => {
      const before = id ? await tx.category.findUnique({ where: { id } }) : null;
      if (id && !before) throw new AdminError("That category no longer exists.");
      // Business rules and links depend on the slug, so it is fixed after creation.
      const row = before
        ? await tx.category.update({
            where: { id: before.id },
            data: { ...data, slug: before.slug },
          })
        : await tx.category.create({ data });
      if (before && !before.isActive && row.isActive) {
        const waiting = await tx.product.findMany({
          where: { categoryId: row.id, stockAlerts: { some: { notifiedAt: null } } },
          select: { id: true },
        });
        for (const p of waiting) await notifyBackInStock(tx, p.id);
      }
      await writeAudit(tx, actorId, {
        action: before ? "UPDATE" : "CREATE",
        entity: "Category",
        entityId: row.id,
        before,
        after: row,
      });
      return row;
    });
  } catch (e) {
    return clash(e, "Another category already uses that slug.");
  }
}

export async function deleteCategory(actorId: string, id: string) {
  await transaction(async (tx) => {
    const before = await tx.category.findUnique({
      where: { id },
      include: { _count: { select: { products: true, children: true } } },
    });
    if (!before) throw new AdminError("That category no longer exists.");
    if (before._count.products || before._count.children)
      throw new AdminError("Move its products first, or make the category inactive.");
    await tx.category.delete({ where: { id } });
    await writeAudit(tx, actorId, { action: "DELETE", entity: "Category", entityId: id, before });
  });
}

export const listCategories = () =>
  prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });

// ───────── Coupons

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.");
const optionalLimit = int(1, 10_000_000).nullable();

export const couponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{3,20}$/, "Use 3–20 letters or digits."),
    type: z.enum(["PERCENT", "FLAT"]),
    value: int(1, 10_000_000),
    maxDiscount: optionalLimit,
    minOrder: optionalLimit,
    validFrom: day,
    validTo: day,
    usageLimit: optionalLimit,
    perUserLimit: int(1, 1000),
    isActive: z.boolean(),
    b2bOnly: z.boolean(),
    firstOrderOnly: z.boolean(),
    categorySlug: z.string().trim().max(60).nullable(),
  })
  .refine((c) => c.type !== "PERCENT" || c.value <= 90, {
    path: ["value"],
    message: "A percentage can be at most 90.",
  })
  .refine((c) => c.validTo >= c.validFrom, {
    path: ["validTo"],
    message: "The end date is before the start date.",
  });

export async function saveCoupon(actorId: string, input: unknown, id?: string) {
  const d = parse(couponSchema, input);
  // Valid from the start of the first day to the end of the last, India time.
  const data = {
    ...d,
    validFrom: istDayStart(d.validFrom),
    validTo: new Date(istDayStart(d.validTo).getTime() + 86_400_000 - 1),
  };
  try {
    return await transaction(async (tx) => {
      const before = id ? await tx.coupon.findUnique({ where: { id } }) : null;
      if (id && !before) throw new AdminError("That coupon no longer exists.");
      const row = before
        ? await tx.coupon.update({ where: { id: before.id }, data })
        : await tx.coupon.create({ data });
      await writeAudit(tx, actorId, {
        action: before ? "UPDATE" : "CREATE",
        entity: "Coupon",
        entityId: row.id,
        before,
        after: row,
      });
      return row;
    });
  } catch (e) {
    return clash(e, "That coupon code already exists.");
  }
}

export async function deleteCoupon(actorId: string, id: string) {
  await transaction(async (tx) => {
    const before = await tx.coupon.findUnique({
      where: { id },
      include: { _count: { select: { redemptions: true } } },
    });
    if (!before) throw new AdminError("That coupon no longer exists.");
    if (before._count.redemptions)
      throw new AdminError("This coupon has been used. Make it inactive instead.");
    await tx.coupon.delete({ where: { id } });
    await writeAudit(tx, actorId, { action: "DELETE", entity: "Coupon", entityId: id, before });
  });
}

// ───────── Reviews and enquiries

export async function setReviewHidden(actorId: string, id: string, isHidden: boolean) {
  await transaction(async (tx) => {
    const before = await tx.review.findUnique({ where: { id } });
    if (!before) throw new AdminError("That review no longer exists.");
    if (before.isHidden === isHidden) return;
    await tx.review.update({ where: { id }, data: { isHidden } });
    await updateRating(tx, before.productId);
    await writeAudit(tx, actorId, {
      action: isHidden ? "HIDE" : "SHOW",
      entity: "Review",
      entityId: id,
      before: { isHidden: before.isHidden },
      after: { isHidden },
    });
  });
}

export async function setEnquiryStatus(actorId: string, id: string, status: unknown) {
  const next = parse(z.enum(["NEW", "IN_PROGRESS", "CLOSED"]), status);
  await transaction(async (tx) => {
    const before = await tx.enquiry.findUnique({ where: { id } });
    if (!before) throw new AdminError("That enquiry no longer exists.");
    if (before.status === next) return;
    await tx.enquiry.update({ where: { id }, data: { status: next } });
    await writeAudit(tx, actorId, {
      action: "UPDATE",
      entity: "Enquiry",
      entityId: id,
      before: { status: before.status },
      after: { status: next },
    });
  });
}

export async function deleteEnquiry(actorId: string, id: string) {
  await transaction(async (tx) => {
    const before = await tx.enquiry.findUnique({ where: { id } });
    if (!before) throw new AdminError("That enquiry no longer exists.");
    await tx.enquiry.delete({ where: { id } });
    await writeAudit(tx, actorId, { action: "DELETE", entity: "Enquiry", entityId: id, before });
  });
}

// ───────── Settings

export const settingsSchema = z.object({
  flatShippingFee: rupees,
  hazmatFee: rupees,
  freeShippingThreshold: rupees,
  codLimit: rupees,
  companyState: z.string().trim().min(2, "Enter the state.").max(60),
  defaultGstRatePct: int(0, 50),
  /** Category id → GST rate. */
  categoryGst: z.record(z.string(), int(0, 50)),
});

export async function saveSettings(actorId: string, input: unknown) {
  const { categoryGst, ...s } = parse(settingsSchema, input);
  await transaction(async (tx) => {
    const before: Record<string, unknown> = { ...(await getSettings(tx)) };
    const values: [string, Prisma.InputJsonValue][] = [
      ["shipping.flatFeePaise", s.flatShippingFee * 100],
      ["shipping.hazmatFeePaise", s.hazmatFee * 100],
      ["shipping.freeThresholdPaise", s.freeShippingThreshold * 100],
      ["payment.codLimitPaise", s.codLimit * 100],
      ["company.state", s.companyState],
      ["gst.defaultRatePct", s.defaultGstRatePct],
    ];
    for (const [key, value] of values)
      await tx.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
    const after: Record<string, unknown> = { ...s };
    for (const c of await tx.category.findMany()) {
      const rate = categoryGst[c.id];
      if (rate === undefined || rate === c.gstRatePct) continue;
      await tx.category.update({ where: { id: c.id }, data: { gstRatePct: rate } });
      before[`gst.${c.slug}`] = c.gstRatePct;
      after[`gst.${c.slug}`] = rate;
    }
    await writeAudit(tx, actorId, {
      action: "UPDATE",
      entity: "Setting",
      entityId: "store",
      before,
      after,
    });
  });
}
