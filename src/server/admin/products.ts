/** Products and inventory (SPEC §7.2, §7.3). No Next.js imports, so it can be integration-tested. */
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { APPLICATIONS } from "@/lib/catalog/taxonomy";
import { AdminError, transaction, writeAudit } from "@/server/admin/audit";
import { notifyBackInStock } from "@/server/stock";

const int = (min: number, max: number) => z.number().int().min(min).max(max);
const optionalInt = (max: number) => int(0, max).nullable();
const optionalNum = (max: number) => z.number().min(0).max(max).nullable();
const text = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) => text(max).transform((v) => v || null);
/** Same-site paths only: no `javascript:` and no other hosts. */
const sitePath = z
  .string()
  .trim()
  .regex(/^\/(?![/\\])[\w\-./]*$/, "Use a path such as /documents/…");

export const MAX_STOCK = 100_000;

export const productSchema = z
  .object({
    name: text(120).min(3, "Enter a name of at least 3 characters."),
    sku: text(40).min(3, "Enter a SKU.").toUpperCase(),
    categoryId: z.string().min(1, "Choose a category."),
    variantGroup: optionalText(60),
    applications: z.array(z.enum(APPLICATIONS)),
    shortDescription: text(240).min(3, "Enter a short description."),
    description: text(8000).min(3, "Enter a description."),
    images: z.array(sitePath).min(1, "Pick at least one image.").max(3, "Pick up to 3 images."),
    documents: z.array(z.object({ label: text(60).min(1), path: sitePath })).max(6),
    price: int(0, 10_000_000),
    mrp: int(0, 10_000_000),
    priceOnRequest: z.boolean(),
    stock: int(0, MAX_STOCK),
    lowStockThreshold: int(0, MAX_STOCK),
    warrantyMonths: int(0, 240),
    isFeatured: z.boolean(),
    isNew: z.boolean(),
    isHazmat: z.boolean(),
    serialized: z.boolean(),
    isActive: z.boolean(),
    chemistry: z.enum(["NMC", "LFP", "LTO", "LCO", "LIPO"]).nullable(),
    cellFormat: z.enum(["C18650", "C21700", "C26650", "C32700", "PRISMATIC", "POUCH"]).nullable(),
    nominalVoltage: optionalNum(2000),
    capacityAh: optionalNum(10_000),
    energyWh: optionalInt(10_000_000),
    configuration: optionalText(40),
    seriesCount: optionalInt(400),
    contDischargeA: optionalInt(5000),
    peakDischargeA: optionalInt(5000),
    cycleLife: optionalInt(100_000),
    weightKg: optionalNum(10_000),
    lengthMm: optionalInt(10_000),
    widthMm: optionalInt(10_000),
    heightMm: optionalInt(10_000),
    connector: optionalText(60),
    bmsIncluded: z.boolean().nullable(),
    bmsType: z.enum(["STANDARD", "SMART_BT"]).nullable(),
    tempMinC: int(-100, 200).nullable(),
    tempMaxC: int(-100, 200).nullable(),
    certifications: z.array(text(60).min(1)).max(12),
    chargerOutputV: optionalNum(2000),
    chargerCurrentA: optionalNum(2000),
    controllerMaxA: optionalInt(5000),
    motorPowerW: optionalInt(100_000),
    tiers: z
      .array(z.object({ minQty: int(2, 10_000), discountPct: int(1, 90) }))
      .max(5)
      .refine((t) => new Set(t.map((x) => x.minQty)).size === t.length, "Tier quantities repeat."),
  })
  .refine((p) => p.priceOnRequest || p.price > 0, {
    path: ["price"],
    message: "Enter a price, or mark the product price on request.",
  })
  .refine((p) => p.priceOnRequest || p.mrp >= p.price, {
    path: ["mrp"],
    message: "MRP cannot be below the price.",
  });
export type ProductInput = z.input<typeof productSchema>;

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);

export function firstIssue(error: z.ZodError) {
  const issue = error.issues[0]!;
  return issue.path.length ? `${issue.path.join(".")}: ${issue.message}` : issue.message;
}

/** What the audit log compares: the editable fields, with tiers. */
function snapshot(p: Prisma.ProductGetPayload<{ include: { priceTiers: true } }>) {
  const { priceTiers, ...fields } = p;
  const rest: Record<string, unknown> = { ...fields };
  for (const k of ["createdAt", "updatedAt", "ratingAvg", "ratingCount"]) delete rest[k];
  rest.tiers = [...priceTiers]
    .sort((a, b) => a.minQty - b.minQty)
    .map((t) => `${t.minQty}+: ${t.discountPct}%`);
  return rest;
}

/** Create a product, or update the one with this id. */
export async function saveProduct(actorId: string, input: unknown, id?: string) {
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) throw new AdminError(firstIssue(parsed.error));
  const { tiers, ...data } = parsed.data;
  data.energyWh ??=
    data.nominalVoltage && data.capacityAh
      ? Math.round(data.nominalVoltage * data.capacityAh)
      : null;
  try {
    return await transaction(async (tx) => {
      if (!(await tx.category.findUnique({ where: { id: data.categoryId } })))
        throw new AdminError("Choose a category.");
      const include = { priceTiers: true } as const;
      const before = id ? await tx.product.findUnique({ where: { id }, include }) : null;
      if (id && !before) throw new AdminError("That product no longer exists.");

      // The slug is the product's address, so it never changes once created.
      let slug = before?.slug;
      if (!slug) {
        const base = slugify(data.name) || "product";
        slug = base;
        for (let n = 2; await tx.product.findUnique({ where: { slug } }); n++)
          slug = `${base}-${n}`;
        if (!data.documents.length)
          data.documents = [{ label: "Datasheet (PDF)", path: `/documents/${slug}/datasheet` }];
      }
      const row = before
        ? await tx.product.update({ where: { id: before.id }, data })
        : await tx.product.create({ data: { ...data, slug } });
      await tx.priceTier.deleteMany({ where: { productId: row.id } });
      if (tiers.length)
        await tx.priceTier.createMany({ data: tiers.map((t) => ({ ...t, productId: row.id })) });
      await notifyBackInStock(tx, row.id);
      const after = await tx.product.findUniqueOrThrow({ where: { id: row.id }, include });
      await writeAudit(tx, actorId, {
        action: before ? "UPDATE" : "CREATE",
        entity: "Product",
        entityId: row.id,
        before: before && snapshot(before),
        after: snapshot(after),
      });
      return { id: row.id, slug };
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      throw new AdminError("Another product already uses that SKU.");
    throw e;
  }
}

export async function setActive(actorId: string, ids: string[], isActive: boolean) {
  if (!ids.length) throw new AdminError("Select at least one product.");
  return transaction(async (tx) => {
    const rows = await tx.product.findMany({
      where: { id: { in: ids.slice(0, 200) }, isActive: !isActive },
      select: { id: true },
    });
    for (const { id } of rows) {
      await tx.product.update({ where: { id }, data: { isActive } });
      if (isActive) await notifyBackInStock(tx, id);
      await writeAudit(tx, actorId, {
        action: isActive ? "ACTIVATE" : "DEACTIVATE",
        entity: "Product",
        entityId: id,
        before: { isActive: !isActive },
        after: { isActive },
      });
    }
    return rows.length;
  });
}

/** Inline stock edit (SPEC §7.3). Returns how many waiting customers were told. */
export async function setStock(actorId: string, id: string, stock: number) {
  if (!Number.isInteger(stock) || stock < 0 || stock > MAX_STOCK)
    throw new AdminError(`Stock must be a whole number from 0 to ${MAX_STOCK}.`);
  return transaction(async (tx) => {
    // Locked, so an order being placed cannot slip between the read and the write.
    await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${id} FOR UPDATE`;
    const before = await tx.product.findUnique({ where: { id }, select: { stock: true } });
    if (!before) throw new AdminError("That product no longer exists.");
    if (before.stock === stock) return 0;
    await tx.product.update({ where: { id }, data: { stock } });
    const sent = await notifyBackInStock(tx, id);
    await writeAudit(tx, actorId, {
      action: "STOCK",
      entity: "Product",
      entityId: id,
      before,
      after: { stock },
    });
    return sent;
  });
}

export type ProductFilter = { q?: string; category?: string; status?: string; low?: boolean };

export async function listProducts(f: ProductFilter) {
  const q = f.q?.trim();
  const rows = await prisma.product.findMany({
    where: {
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { sku: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(f.category ? { categoryId: f.category } : {}),
      ...(f.status === "active" ? { isActive: true } : {}),
      ...(f.status === "inactive" ? { isActive: false } : {}),
    },
    include: { category: true },
    orderBy: { name: "asc" },
  });
  // A column-to-column comparison; the catalogue is small enough to filter here.
  return f.low ? rows.filter((p) => p.stock <= p.lowStockThreshold) : rows;
}
