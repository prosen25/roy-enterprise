"use server";

import { features } from "@/lib/features";
import type { OrderStatusCode } from "@/lib/orders/state";
import { trackOrder } from "@/server/orders/service";

export type TrackState =
  | {
      orderNo: string;
      status: OrderStatusCode;
      courier: string | null;
      events: { id: string; status: OrderStatusCode; note: null; createdAt: Date }[];
    }
  | { error: string }
  | undefined;

/** Read-only and minimal: no address, items or prices are returned to an anonymous visitor. */
export async function trackAction(_prev: TrackState, formData: FormData): Promise<TrackState> {
  if (!features.cart) return { error: "Order tracking is not available." };
  const order = await trackOrder(
    String(formData.get("orderNo") ?? ""),
    String(formData.get("email") ?? ""),
  );
  if (!order) return { error: "No order matches that number and email." };
  return {
    orderNo: order.orderNo,
    status: order.status,
    courier: order.awbNumber ? `${order.courierName} · AWB ${order.awbNumber}` : null,
    // Notes can contain the customer's cancellation reason, so they are left out.
    events: order.events.map((e) => ({
      id: e.id,
      status: e.status,
      note: null,
      createdAt: e.createdAt,
    })),
  };
}
