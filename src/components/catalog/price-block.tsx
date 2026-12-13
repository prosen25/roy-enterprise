import { cn } from "@/lib/utils";
import { formatINR, percentOff, tierHint, tierRows, type Tier } from "@/lib/catalog/price";

/** Price, MRP struck through, % off, GST note and tier hint (SPEC §10.2 PriceBlock). */
export function PriceBlock({
  price,
  mrp,
  priceOnRequest,
  tiers,
  size = "md",
  showGstNote = false,
  showTierTable = false,
  className,
}: {
  price: number;
  mrp: number;
  priceOnRequest?: boolean;
  tiers?: Tier[];
  size?: "sm" | "md" | "lg";
  showGstNote?: boolean;
  showTierTable?: boolean;
  className?: string;
}) {
  if (priceOnRequest) {
    return (
      <div className={className}>
        <p
          className={cn(
            "font-heading font-bold text-primary-700",
            size === "lg" ? "text-2xl" : "text-lg",
          )}
        >
          Price on request
        </p>
        <p className="text-xs text-neutral-500">Quote only. Contact us for pricing.</p>
      </div>
    );
  }
  const off = percentOff(price, mrp);
  const hint = tiers ? tierHint(tiers) : null;
  return (
    <div className={className}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span
          className={cn(
            "tabular font-heading font-bold text-primary-700",
            size === "lg" ? "text-3xl" : size === "md" ? "text-xl" : "text-base",
          )}
          data-testid="price"
        >
          {formatINR(price)}
        </span>
        {off > 0 && (
          <>
            <s className="tabular text-sm text-neutral-500" aria-label={`MRP ${formatINR(mrp)}`}>
              {formatINR(mrp)}
            </s>
            <span className="text-sm font-semibold text-primary-600">{off}% off</span>
          </>
        )}
      </div>
      {showGstNote && <p className="mt-0.5 text-xs text-neutral-500">Inclusive of GST</p>}
      {hint && size !== "sm" && <p className="mt-1 text-xs font-medium text-primary-700">{hint}</p>}
      {showTierTable && tiers && tiers.length > 0 && (
        <table className="mt-3 w-full max-w-sm text-sm">
          <caption className="sr-only">Quantity discounts</caption>
          <thead>
            <tr className="text-left text-xs text-neutral-500">
              <th className="py-1 pr-3 font-medium">Quantity</th>
              <th className="py-1 pr-3 font-medium">Unit price</th>
              <th className="py-1 font-medium">Saving</th>
            </tr>
          </thead>
          <tbody>
            {tierRows(price, tiers).map((r) => (
              <tr key={r.minQty} className="border-t border-border">
                <td className="tabular py-1.5 pr-3">{r.range}</td>
                <td className="tabular py-1.5 pr-3 font-medium">{formatINR(r.unitPrice)}</td>
                <td className="py-1.5 text-primary-600">
                  {r.discountPct > 0 ? `${r.discountPct}% off` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
