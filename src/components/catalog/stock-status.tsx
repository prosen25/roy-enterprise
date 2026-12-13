import { Badge } from "@/components/ui/badge";
import { BatteryLevel } from "@/components/ui/battery-level";
import { stockState, type CatalogProduct } from "@/lib/catalog/types";

/** Card badge: only shown for non-normal states. */
export function StockBadge({
  product,
}: {
  product: Pick<CatalogProduct, "stock" | "lowStockThreshold">;
}) {
  const s = stockState(product);
  if (s === "out") return <Badge variant="danger">Out of stock</Badge>;
  if (s === "low") return <Badge variant="warning">Low stock</Badge>;
  return null;
}

/** Product-page stock line with a BatteryLevel gauge (SPEC §10.2). */
export function StockStatus({
  product,
}: {
  product: Pick<CatalogProduct, "stock" | "lowStockThreshold">;
}) {
  const s = stockState(product);
  if (s === "out")
    return (
      <p
        className="flex items-center gap-2 text-sm font-semibold text-danger"
        data-testid="stock-status"
      >
        <BatteryLevel value={0} label="Out of stock" /> Out of stock
      </p>
    );
  if (s === "low")
    return (
      <p
        className="flex items-center gap-2 text-sm font-semibold text-amber-800"
        data-testid="stock-status"
      >
        <BatteryLevel value={20} label="Low stock" /> Only {product.stock} left
      </p>
    );
  return (
    <p
      className="flex items-center gap-2 text-sm font-semibold text-primary-600"
      data-testid="stock-status"
    >
      <BatteryLevel value={100} label="In stock" /> In stock
    </p>
  );
}
