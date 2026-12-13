import { cn } from "@/lib/utils";

const SEGMENTS = 5;

/**
 * Horizontal battery outline with segmented fill, 0–100% (SPEC §10.2).
 * `tone="auto"` turns amber at ≤ 20% (low stock) and red at 0%.
 */
export function BatteryLevel({
  value,
  tone = "auto",
  label,
  className,
}: {
  value: number;
  tone?: "auto" | "primary" | "warning";
  label?: string;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const filled = pct === 0 ? 0 : Math.max(1, Math.ceil((pct / 100) * SEGMENTS));
  const low = tone === "warning" || (tone === "auto" && pct <= 20);
  const fill = pct === 0 ? "bg-danger" : low ? "bg-warning" : "bg-primary-500";
  return (
    <span
      role="img"
      aria-label={label ?? `Battery level ${pct}%`}
      data-level={pct}
      className={cn("inline-flex items-center", className)}
    >
      <span className="flex h-5 w-12 items-center gap-0.5 rounded-[4px] border-2 border-primary-700 p-0.5">
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span
            key={i}
            data-filled={i < filled}
            className={cn("h-full flex-1 rounded-[1px]", i < filled ? fill : "bg-primary-100")}
          />
        ))}
      </span>
      <span className="h-2 w-1 rounded-r-sm bg-primary-700" aria-hidden />
    </span>
  );
}
