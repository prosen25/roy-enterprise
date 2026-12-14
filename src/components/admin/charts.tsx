/** Single-series bar charts in the brand green: no legend, hover values and a table view. */
import { formatINR } from "@/lib/catalog/price";

const short = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/** A round number at or above the largest value, for the top gridline. */
function niceMax(max: number) {
  if (max <= 0) return 1000;
  const unit = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 2.5, 5, 10].map((m) => m * unit).find((v) => v >= max)!;
}

export function RevenueChart({
  series,
}: {
  series: { day: string; revenue: number; orders: number }[];
}) {
  const max = niceMax(Math.max(...series.map((d) => d.revenue)));
  return (
    <figure className="space-y-2">
      <div className="flex gap-2">
        <div
          className="tabular flex h-44 flex-col justify-between text-right text-xs text-neutral-500"
          aria-hidden
        >
          <span>{formatINR(max)}</span>
          <span>{formatINR(max / 2)}</span>
          <span>{formatINR(0)}</span>
        </div>
        <div className="relative h-44 flex-1">
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden>
            <span className="border-t border-border" />
            <span className="border-t border-border" />
            <span className="border-t border-neutral-500" />
          </div>
          <ol className="relative flex h-full items-end gap-0.5" data-testid="revenue-chart">
            {series.map((d, i) => (
              <li key={d.day} className="group relative flex h-full flex-1 items-end">
                <span
                  className="block w-full rounded-t bg-primary-600 group-hover:bg-primary-700"
                  style={{ height: `${(d.revenue / max) * 100}%` }}
                />
                <span
                  className={`tabular pointer-events-none absolute top-0 z-10 hidden whitespace-nowrap rounded-md border border-border bg-white px-2 py-1 text-xs shadow-card group-hover:block ${
                    i > series.length / 2 ? "right-0" : "left-0"
                  }`}
                >
                  {short(d.day)}: <strong>{formatINR(d.revenue)}</strong> · {d.orders} order
                  {d.orders === 1 ? "" : "s"}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <figcaption className="flex justify-between text-xs text-neutral-500">
        <span>{short(series[0]!.day)}</span>
        <span>{short(series[series.length - 1]!.day)}</span>
      </figcaption>
      <details className="text-sm">
        <summary className="cursor-pointer text-primary-600">Show as a table</summary>
        <div className="mt-2 max-h-56 overflow-y-auto">
          <table className="tabular w-full text-left text-xs">
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Orders</th>
                <th scope="col">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {series.map((d) => (
                <tr key={d.day}>
                  <td>{short(d.day)}</td>
                  <td>{d.orders}</td>
                  <td>{formatINR(d.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/** Horizontal bars with the value written beside each, so the list is its own table. */
export function BarList({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <dl className="space-y-2 text-sm">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-3" title={`${r.label}: ${r.value}`}>
          <dt className="w-32 shrink-0">{r.label}</dt>
          <dd className="flex flex-1 items-center gap-2">
            <span
              className="block h-3 rounded-r bg-primary-600"
              style={{ width: `${(r.value / max) * 85}%` }}
              aria-hidden
            />
            <span className="tabular">{r.value}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
