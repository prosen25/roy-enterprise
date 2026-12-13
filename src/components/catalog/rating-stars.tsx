import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function RatingStars({
  value,
  count,
  className,
  showCount = true,
}: {
  value: number;
  count?: number;
  className?: string;
  showCount?: boolean;
}) {
  const label =
    count === 0 || (count === undefined && value === 0)
      ? "No reviews yet"
      : `Rated ${value.toFixed(1)} out of 5${count !== undefined ? ` from ${count} reviews` : ""}`;
  return (
    <span
      className={cn("inline-flex items-center gap-1 text-xs", className)}
      role="img"
      aria-label={label}
    >
      <span className="flex" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            className={cn(
              "h-3.5 w-3.5",
              value >= i - 0.25 ? "fill-amber-400 text-amber-400" : "text-neutral-500/50",
            )}
          />
        ))}
      </span>
      {showCount && (
        <span className="tabular text-neutral-500" aria-hidden>
          {count ? `${value.toFixed(1)} (${count})` : "No reviews"}
        </span>
      )}
    </span>
  );
}
