import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/orders/format";
import { nextFulfilmentStatus, STATUS_LABELS, type OrderStatusCode } from "@/lib/orders/state";

type Event = { id: string; status: OrderStatusCode; note: string | null; createdAt: Date };

/** Tracking timeline from OrderEvent, followed by the steps still to come (SPEC §10.2). */
export function StatusTimeline({ status, events }: { status: OrderStatusCode; events: Event[] }) {
  const upcoming: OrderStatusCode[] = [];
  for (let s = nextFulfilmentStatus(status); s; s = nextFulfilmentStatus(s)) upcoming.push(s);
  return (
    <ol className="space-y-3" data-testid="timeline">
      {events.map((e) => (
        <li key={e.id} className="flex gap-3 text-sm">
          <span
            className={cn(
              "mt-1 h-3 w-3 shrink-0 rounded-full",
              e.status === "CANCELLED" || e.status === "PAYMENT_FAILED"
                ? "bg-danger"
                : "bg-primary-500",
            )}
            aria-hidden
          />
          <div>
            <p className="font-semibold">{STATUS_LABELS[e.status]}</p>
            <p className="text-xs text-neutral-500">
              {formatDateTime(e.createdAt)}
              {e.note ? ` · ${e.note}` : ""}
            </p>
          </div>
        </li>
      ))}
      {upcoming.map((s) => (
        <li key={s} className="flex gap-3 text-sm text-neutral-500">
          <span className="mt-1 h-3 w-3 shrink-0 rounded-full border-2 border-border" aria-hidden />
          <p>{STATUS_LABELS[s]} (to come)</p>
        </li>
      ))}
    </ol>
  );
}
