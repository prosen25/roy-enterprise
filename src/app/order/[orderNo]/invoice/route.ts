import { auth } from "@/auth";
import { features } from "@/lib/features";
import { isAdmin } from "@/lib/roles";
import { hasInvoice } from "@/lib/orders/state";
import { buildInvoice } from "@/server/orders/invoice";
import { getOrder } from "@/server/orders/service";
import { getSettings } from "@/server/settings";

export const dynamic = "force-dynamic";

/** FR-ORD-02: the order owner or an admin, once the order is CONFIRMED. */
export async function GET(_req: Request, { params }: { params: Promise<{ orderNo: string }> }) {
  const notFound = () => new Response("Not found", { status: 404 });
  const user = (await auth())?.user;
  if (!features.cart || !user?.id) return notFound();
  const { orderNo } = await params;
  const order = await getOrder({ orderNo }, isAdmin(user.role) ? undefined : user.id);
  if (!order || !hasInvoice(order.status)) return notFound();
  const pdf = buildInvoice(order, await getSettings());
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="invoice-${order.orderNo}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
