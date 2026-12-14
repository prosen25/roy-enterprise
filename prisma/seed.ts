import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { seedP0 } from "./seed/p0-users";
import { seedP1 } from "./seed/p1-catalog";
import { seedP2 } from "./seed/p2-orders";
import { seedP3 } from "./seed/p3-compat";

// Seeds run in phase order; seeding up to phase N gives a working demo of phase N (PLAN §2.2).
// Idempotent: re-running resets catalogue stock and prices to the seed values.
const prisma = new PrismaClient();

async function main() {
  await seedP0(prisma);
  console.log("Seeded: p0-users");
  const p1 = await seedP1(prisma);
  console.log(
    `Seeded: p1-catalog (${p1.products} products, ${p1.reviews} reviews, ${p1.pins} PIN codes)`,
  );
  const p2 = await seedP2(prisma);
  console.log(
    `Seeded: p2-orders (${p2.coupons} coupons, ${p2.created} of ${p2.orders} orders new)`,
  );
  const p3 = await seedP3(prisma);
  console.log(`Seeded: p3-compat (${p3.rules} compatibility overrides)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
