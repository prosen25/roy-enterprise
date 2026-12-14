/** P4 seed (SPEC §6.3, §1.3): cell options, price inputs and Ravi's saved pack. */
import type { PrismaClient } from "@prisma/client";
import { DEFAULT_PRICING } from "../../src/lib/battery-math/pack";

export const RAVI_SHARE_CODE = "RAV48EBK";

/** code, name, chemistry, prismatic, V, Ah, max A, g, ₹, width, depth, height (mm) */
const CELLS = [
  ["18650-nmc-2600", "18650 NMC 2600 mAh", "NMC", false, 3.6, 2.6, 10, 46, 180, 19, 19, 65],
  ["18650-nmc-3200", "18650 NMC 3200 mAh", "NMC", false, 3.6, 3.2, 8, 48, 240, 19, 19, 65],
  ["21700-nmc-5000", "21700 NMC 5000 mAh", "NMC", false, 3.6, 5, 15, 70, 320, 21, 21, 70],
  ["32700-lfp-6000", "32700 LFP 6000 mAh", "LFP", false, 3.2, 6, 18, 145, 260, 32, 32, 70],
  ["prismatic-lfp-50", "Prismatic LFP 50 Ah", "LFP", true, 3.2, 50, 50, 1050, 2300, 29, 148, 130],
  [
    "prismatic-lfp-100",
    "Prismatic LFP 100 Ah",
    "LFP",
    true,
    3.2,
    100,
    100,
    2000,
    4200,
    50,
    160,
    120,
  ],
] as const;

export async function seedP4(prisma: PrismaClient) {
  for (const [sortOrder, row] of CELLS.entries()) {
    const [code, name, chemistry, prismatic, nominalV, capacityAh, maxA, weightG] = row;
    const [, , , , , , , , costRupees, widthMm, depthMm, heightMm] = row;
    const data = {
      name,
      chemistry,
      prismatic,
      nominalV,
      capacityAh,
      maxA,
      weightG,
      costRupees,
      widthMm,
      depthMm,
      heightMm,
      isActive: true,
      sortOrder,
    };
    await prisma.builderCellOption.upsert({
      where: { code },
      update: data,
      create: { code, ...data },
    });
  }
  await prisma.builderPricing.upsert({
    where: { id: "default" },
    update: { inputs: DEFAULT_PRICING },
    create: { id: "default", inputs: DEFAULT_PRICING },
  });

  const ravi = await prisma.user.findUniqueOrThrow({ where: { email: "ravi@demo.roy" } });
  const cell = await prisma.builderCellOption.findUniqueOrThrow({
    where: { code: "21700-nmc-5000" },
  });
  // A 48 V 30 Ah e-bike pack.
  await prisma.packConfig.upsert({
    where: { shareCode: RAVI_SHARE_CODE },
    update: {},
    create: {
      shareCode: RAVI_SHARE_CODE,
      userId: ravi.id,
      cellOptionId: cell.id,
      series: 13,
      parallel: 6,
      targetA: 30,
      bmsA: 30,
      bmsType: "STANDARD",
      casing: "ABS",
      connector: "XT60",
    },
  });
  return { cells: CELLS.length };
}
