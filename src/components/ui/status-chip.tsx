import { Badge } from "@/components/ui/badge";

type Tone = "default" | "solid" | "warning" | "danger" | "neutral" | "accent";

/** Colour per status. Later phases register their statuses here. */
const STATUS_TONE: Record<string, Tone> = {
  PLACED: "neutral",
  PENDING: "warning",
  CONFIRMED: "default",
  PACKED: "default",
  SHIPPED: "default",
  OUT_FOR_DELIVERY: "default",
  PENDING_PAYMENT: "warning",
  PAYMENT_FAILED: "danger",
  DELIVERED: "solid",
  APPROVED: "solid",
  ACTIVE: "solid",
  NEW: "accent",
  IN_PROGRESS: "warning",
  CLOSED: "neutral",
  CANCELLED: "danger",
  REJECTED: "danger",
  FAILED: "danger",
};

export function statusTone(status: string): Tone {
  return STATUS_TONE[status.toUpperCase()] ?? "neutral";
}

export function StatusChip({ status }: { status: string }) {
  return (
    <Badge variant={statusTone(status)} data-status={status}>
      {status
        .replace(/_/g, " ")
        .toLowerCase()
        .replace(/^\w/, (c) => c.toUpperCase())}
    </Badge>
  );
}
