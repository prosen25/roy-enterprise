/** A few manual compatibility overrides (SPEC §6.4, §9.2). Everything else is computed. */
import type { PrismaClient } from "@prisma/client";

const RULES: [skuA: string, skuB: string, compatible: boolean, reason: string][] = [
  [
    "RE-CHG-003",
    "RE-SPL-004",
    false,
    "Plug does not fit: the telecom battery has an SB120 terminal and is charged by its rack rectifier",
  ],
  [
    "RE-CHG-004",
    "RE-SPL-006",
    false,
    "Medical cart batteries must be charged by the certified on-board charger",
  ],
  ["RE-EVC-004", "RE-EVC-001", true, "Throttle and display are wired for this motor kit"],
];

export async function seedP3(prisma: PrismaClient) {
  const skus = [...new Set(RULES.flatMap(([a, b]) => [a, b]))];
  const products = await prisma.product.findMany({
    where: { sku: { in: skus } },
    select: { id: true, sku: true },
  });
  const id = new Map(products.map((p) => [p.sku, p.id]));
  for (const [a, b, compatible, reason] of RULES) {
    const key = { productAId: id.get(a)!, productBId: id.get(b)! };
    await prisma.compatibilityRule.upsert({
      where: { productAId_productBId: key },
      update: { compatible, reason },
      create: { ...key, compatible, reason },
    });
  }
  return { rules: RULES.length };
}
