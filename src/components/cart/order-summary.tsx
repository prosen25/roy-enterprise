import { formatINR } from "@/lib/catalog/price";
import { formatPaise } from "@/lib/orders/format";

export type Totals = {
  subtotal: number;
  tierDiscount: number;
  couponDiscount: number;
  shippingFee: number;
  hazmatFee: number;
  total: number;
  gstPaise: number;
};

/** FR-CRT-04. Business discount and Green Credits lines arrive in P6 and P8. */
export function OrderSummary({
  totals,
  couponCode,
}: {
  totals: Totals;
  couponCode?: string | null;
}) {
  const row = (label: string, value: string, id: string, saving = false) => (
    <div className="flex justify-between gap-4" data-testid={`summary-${id}`}>
      <dt>{label}</dt>
      <dd className={saving ? "tabular text-primary-600" : "tabular"}>{value}</dd>
    </div>
  );
  return (
    <div className="space-y-2 text-sm" data-testid="order-summary">
      <dl className="space-y-2">
        {row("Subtotal", formatINR(totals.subtotal), "subtotal")}
        {totals.tierDiscount > 0 &&
          row("Bulk (tier) savings", `− ${formatINR(totals.tierDiscount)}`, "tier", true)}
        {totals.couponDiscount > 0 &&
          row(
            `Coupon ${couponCode ?? ""}`,
            `− ${formatINR(totals.couponDiscount)}`,
            "coupon",
            true,
          )}
        {row("Shipping", totals.shippingFee ? formatINR(totals.shippingFee) : "Free", "shipping")}
        {totals.hazmatFee > 0 && row("Hazmat handling", formatINR(totals.hazmatFee), "hazmat")}
        <div
          className="flex justify-between gap-4 border-t border-border pt-2 text-base font-bold text-primary-700"
          data-testid="summary-total"
        >
          <dt>Total</dt>
          <dd className="tabular">{formatINR(totals.total)}</dd>
        </div>
      </dl>
      <p className="text-xs text-neutral-500">Includes GST {formatPaise(totals.gstPaise)}</p>
    </div>
  );
}
