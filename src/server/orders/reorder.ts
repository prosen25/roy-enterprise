import { prisma } from "@/lib/prisma";
import { specOf } from "@/server/builder";
import { addPackToCart, addToCart, CartError } from "@/server/cart";

/** FR-ORD-05: add every still-available line to the cart at current prices. */
export async function reorder(orderId: string, userId: string) {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    include: { items: { include: { packConfig: { include: { cell: true } } } } },
  });
  if (!order) throw new CartError("Order not found.");
  let added = 0;
  const skipped: string[] = [];
  for (const item of order.items) {
    try {
      if (!item.productId && !item.packConfig) throw new CartError("Removed");
      const r = item.packConfig
        ? await addPackToCart({ userId }, specOf(item.packConfig), item.qty)
        : await addToCart({ userId }, item.productId!, item.qty);
      if (r.added > 0) added++;
      if (r.capped) skipped.push(`${item.name} (limited stock)`);
    } catch (e) {
      if (!(e instanceof CartError)) throw e;
      skipped.push(item.name);
    }
  }
  return { added, skipped };
}
