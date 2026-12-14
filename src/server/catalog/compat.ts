import { cache } from "react";
import { prisma } from "@/lib/prisma";
import type { CompatRule } from "@/lib/battery-math";

export const getCompatRules = cache(async (): Promise<CompatRule[]> =>
  prisma.compatibilityRule.findMany({
    select: { productAId: true, productBId: true, compatible: true, reason: true },
  }),
);
