import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { seedP0 } from "./seed/p0-users";

// Seeds run in phase order; seeding up to phase N gives a working demo of phase N (PLAN §2.2).
const prisma = new PrismaClient();

async function main() {
  await seedP0(prisma);
  console.log("Seeded: p0-users");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
