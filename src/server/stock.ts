/**
 * Back-in-stock notifications (BR-STK). Call after any change that can put a product back on sale.
 * Each pending alert is claimed before it is sent, so it is sent exactly once.
 */
import type { Prisma } from "@prisma/client";
import { notifier } from "@/server/adapters/notifier";

export async function notifyBackInStock(tx: Prisma.TransactionClient, productId: string) {
  const product = await tx.product.findUnique({
    where: { id: productId },
    include: { category: true, stockAlerts: { where: { notifiedAt: null } } },
  });
  if (!product || !product.isActive || !product.category.isActive || product.stock <= 0) return 0;
  let sent = 0;
  for (const alert of product.stockAlerts) {
    const claimed = await tx.stockAlert.updateMany({
      where: { id: alert.id, notifiedAt: null },
      data: { notifiedAt: new Date() },
    });
    if (!claimed.count) continue;
    await notifier.notify(tx, alert.userId, {
      type: "BACK_IN_STOCK",
      title: `${product.name} is back in stock`,
      body: "You asked us to tell you. Order while stock lasts.",
      link: `/product/${product.slug}`,
    });
    sent++;
  }
  return sent;
}
