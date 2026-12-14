import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { StoreSettings } from "@/lib/orders/pricing";

type Db = Prisma.TransactionClient;

/** Store rules from the Setting table (editable in P5); money settings are stored in paise. */
export async function getSettings(db: Db = prisma): Promise<StoreSettings> {
  const rows = await db.setting.findMany();
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const num = (key: string, fallback: number) => {
    const v = map.get(key);
    return typeof v === "number" ? v : fallback;
  };
  const state = map.get("company.state");
  return {
    flatShippingFee: num("shipping.flatFeePaise", 14900) / 100,
    hazmatFee: num("shipping.hazmatFeePaise", 9900) / 100,
    freeShippingThreshold: num("shipping.freeThresholdPaise", 500000) / 100,
    codLimit: num("payment.codLimitPaise", 1000000) / 100,
    companyState: typeof state === "string" ? state : "Maharashtra",
    defaultGstRatePct: num("gst.defaultRatePct", 18),
  };
}
