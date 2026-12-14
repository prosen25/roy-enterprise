/**
 * Pack Builder data access (FR-PB). No Next.js imports, so it can be integration-tested.
 * The browser only ever sends a `PackSpec`; prices are computed here from the database.
 */
import { randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  computePack,
  effectiveBmsA,
  type BuilderCell,
  type ComputedPack,
  type PackPricing,
  type PackSpec,
} from "@/lib/battery-math/pack";
import { packSpecSchema } from "@/lib/builder/params";

type Db = Prisma.TransactionClient;

/** An error whose message is safe to show to the user. */
export class BuilderError extends Error {}

export const MAX_SAVED_CONFIGS = 50;

type CellRow = Prisma.BuilderCellOptionGetPayload<object>;
export type PackConfigRow = Prisma.PackConfigGetPayload<{ include: { cell: true } }>;

export const toCell = (r: CellRow): BuilderCell => ({
  code: r.code,
  name: r.name,
  chemistry: r.chemistry === "LFP" ? "LFP" : "NMC",
  prismatic: r.prismatic,
  nominalV: Number(r.nominalV),
  capacityAh: Number(r.capacityAh),
  maxA: r.maxA,
  weightG: r.weightG,
  costRupees: r.costRupees,
  widthMm: r.widthMm,
  depthMm: r.depthMm,
  heightMm: r.heightMm,
});

const money = z.number().int().min(0).max(1_000_000);
const factor = z.number().positive().max(100);
export const pricingSchema = z.object({
  bmsBase: money,
  bmsPerSeries: money,
  bmsFactors: z.object({ "30": factor, "40": factor, "60": factor, "100": factor, "150": factor }),
  smartBms: money,
  casing: z.object({ HEAT_SHRINK: money, ABS: money, ALUMINIUM: money }),
  aluminiumPerCell: money,
  connector: z.object({ XT60: money, XT90: money, SB50: money, M8: money }),
  assemblyBase: money,
  assemblyPerCell: money,
  marginPct: z.number().min(0).max(500),
  gstPct: z.number().int().min(0).max(50),
});

export async function getPricing(db: Db = prisma): Promise<PackPricing> {
  const row = await db.builderPricing.findUnique({ where: { id: "default" } });
  const parsed = pricingSchema.safeParse(row?.inputs);
  if (!parsed.success) throw new BuilderError("Pack pricing is not set up yet.");
  return parsed.data;
}

/** The cells on offer and the price inputs: everything the live summary needs. */
export async function loadBuilder(db: Db = prisma) {
  const rows = await db.builderCellOption.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return { cells: rows.map(toCell), pricing: await getPricing(db) };
}

export const specOf = (c: PackConfigRow): PackSpec => ({
  cell: c.cell.code,
  series: c.series,
  parallel: c.parallel,
  targetA: c.targetA,
  bmsA: c.bmsA,
  bmsType: c.bmsType as PackSpec["bmsType"],
  casing: c.casing as PackSpec["casing"],
  connector: c.connector as PackSpec["connector"],
});

export const buildOf = (c: PackConfigRow, pricing: PackPricing) => {
  const spec = specOf(c);
  const cell = toCell(c.cell);
  return { spec, cell, built: computePack(spec, cell, pricing) };
};

/** Validate what the browser sent and compute it from current cell costs. */
export async function resolveSpec(
  input: unknown,
  db: Db = prisma,
): Promise<{ spec: PackSpec; cellOptionId: string; cell: BuilderCell; built: ComputedPack }> {
  const parsed = packSpecSchema.safeParse(input);
  if (!parsed.success) throw new BuilderError("That configuration is not valid.");
  const row = await db.builderCellOption.findUnique({ where: { code: parsed.data.cell } });
  if (!row?.isActive) throw new BuilderError("That cell is no longer offered. Choose another.");
  const cell = toCell(row);
  const spec = { ...parsed.data, bmsA: effectiveBmsA(parsed.data) };
  const built = computePack(spec, cell, await getPricing(db));
  if (built.errors.length) throw new BuilderError(built.errors[0]!);
  return { spec, cellOptionId: row.id, cell, built };
}

// No 0/O or 1/I, so a code can be read out over the phone.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const newShareCode = () =>
  Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/** The columns that describe a design (everything but its identity and owner). */
export const designColumns = (spec: PackSpec, cellOptionId: string) => ({
  cellOptionId,
  series: spec.series,
  parallel: spec.parallel,
  targetA: spec.targetA,
  bmsA: spec.bmsA,
  bmsType: spec.bmsType,
  casing: spec.casing,
  connector: spec.connector,
});

/** Save a design (signed in). Saving the same design again returns the existing one. */
export async function saveConfig(userId: string, input: unknown) {
  const { spec, cellOptionId } = await resolveSpec(input);
  const design = designColumns(spec, cellOptionId);
  const existing = await prisma.packConfig.findFirst({ where: { userId, ...design } });
  if (existing) return { shareCode: existing.shareCode, created: false };
  if ((await prisma.packConfig.count({ where: { userId } })) >= MAX_SAVED_CONFIGS)
    throw new BuilderError(
      `You can keep ${MAX_SAVED_CONFIGS} saved packs. Delete one to save another.`,
    );
  const shareCode = newShareCode();
  await prisma.packConfig.create({ data: { ...design, shareCode, userId } });
  return { shareCode, created: true };
}

/** A shared design. Cart and order snapshots (no owner) are never shown. */
export async function getSharedConfig(shareCode: string) {
  if (!/^[0-9A-Z]{8}$/.test(shareCode)) return null;
  return prisma.packConfig.findFirst({
    where: { shareCode, userId: { not: null } },
    include: { cell: true },
  });
}

export const listConfigs = (userId: string) =>
  prisma.packConfig.findMany({
    where: { userId },
    include: { cell: true },
    orderBy: { createdAt: "desc" },
  });

export async function deleteConfig(userId: string, id: string) {
  await prisma.packConfig.deleteMany({ where: { id, userId } });
}

/** Remove a cart snapshot once nothing refers to it. */
export const dropSnapshot = (id: string, db: Db = prisma) =>
  db.packConfig.deleteMany({
    where: { id, userId: null, cartItems: { none: {} }, orderItems: { none: {} } },
  });

// ───────── Admin (callers check the role)

export const cellSchema = z.object({
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{3,60}$/, "Use 3–60 lower-case letters, digits or hyphens."),
  name: z.string().trim().min(3, "Enter a name.").max(80),
  chemistry: z.enum(["NMC", "LFP"]),
  prismatic: z.boolean(),
  nominalV: z.number().min(1).max(5),
  capacityAh: z.number().positive().max(1000),
  maxA: z.number().int().positive().max(2000),
  weightG: z.number().int().positive().max(100_000),
  costRupees: money,
  widthMm: z.number().int().positive().max(1000),
  depthMm: z.number().int().positive().max(1000),
  heightMm: z.number().int().positive().max(1000),
  isActive: z.boolean(),
});
export type CellInput = z.infer<typeof cellSchema>;

const audit = (
  db: Db,
  actorId: string,
  action: "CREATE" | "UPDATE",
  entity: string,
  entityId: string,
  before: unknown,
  after: unknown,
) =>
  db.auditLog.create({
    data: {
      actorId,
      action,
      entity,
      entityId,
      before: (before ?? undefined) as Prisma.InputJsonValue | undefined,
      after: after as Prisma.InputJsonValue,
    },
  });

export async function updatePricing(actorId: string, input: unknown) {
  const parsed = pricingSchema.safeParse(input);
  if (!parsed.success) throw new BuilderError("Every price input needs a number of 0 or more.");
  await prisma.$transaction(async (tx) => {
    const before = await tx.builderPricing.findUnique({ where: { id: "default" } });
    await tx.builderPricing.upsert({
      where: { id: "default" },
      update: { inputs: parsed.data },
      create: { id: "default", inputs: parsed.data },
    });
    await audit(tx, actorId, "UPDATE", "BuilderPricing", "default", before?.inputs, parsed.data);
  });
}

/** Create a cell option, or update the one with this id. Cells are retired, never deleted. */
export async function saveCell(actorId: string, input: unknown, id?: string) {
  const parsed = cellSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    throw new BuilderError(`${issue.path.join(".")}: ${issue.message}`);
  }
  try {
    await prisma.$transaction(async (tx) => {
      const before = id ? await tx.builderCellOption.findUnique({ where: { id } }) : null;
      if (id && !before) throw new BuilderError("That cell no longer exists.");
      const row = before
        ? await tx.builderCellOption.update({ where: { id: before.id }, data: parsed.data })
        : await tx.builderCellOption.create({ data: { ...parsed.data, sortOrder: 100 } });
      await audit(
        tx,
        actorId,
        before ? "UPDATE" : "CREATE",
        "BuilderCellOption",
        row.id,
        before && toCell(before),
        parsed.data,
      );
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      throw new BuilderError("Another cell already uses that code.");
    throw e;
  }
}
