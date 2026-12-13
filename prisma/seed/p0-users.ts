import bcrypt from "bcryptjs";
import type { PrismaClient } from "@prisma/client";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "../../src/lib/demo-accounts";

/** SPEC §1.3 demo users, without their later-phase state; plus default settings. */
export async function seedP0(prisma: PrismaClient) {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  for (const a of DEMO_ACCOUNTS) {
    await prisma.user.upsert({
      where: { email: a.email },
      update: { name: a.name, role: a.role, passwordHash },
      create: { email: a.email, name: a.name, role: a.role, passwordHash },
    });
  }

  // Default settings (SPEC §4); later phases read and edit these.
  const settings: Record<string, unknown> = {
    "shipping.flatFeePaise": 14900,
    "shipping.hazmatFeePaise": 9900,
    "shipping.freeThresholdPaise": 500000,
    "gst.defaultRatePct": 18,
    "company.state": "West Bengal",
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.setting.upsert({
      where: { key },
      update: {},
      create: { key, value: value as never },
    });
  }
}
