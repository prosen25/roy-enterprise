import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { RatingStars } from "@/components/catalog/rating-stars";
import type { ProductDetail, ReviewSort } from "@/server/catalog/queries";

const SORTS: { value: ReviewSort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "highest", label: "Highest" },
  { value: "lowest", label: "Lowest" },
];

/** Display-only reviews (FR-CAT-09): average, breakdown by star, sort. Writing arrives in P2. */
export function ReviewsSection({
  slug,
  avg,
  count,
  breakdown,
  reviews,
  sort,
}: {
  slug: string;
  avg: number;
  count: number;
  breakdown: ProductDetail["breakdown"];
  reviews: ProductDetail["reviews"];
  sort: ReviewSort;
}) {
  if (count === 0)
    return (
      <p className="text-sm text-neutral-500">
        No reviews yet. Verified buyers can review after delivery.
      </p>
    );
  return (
    <div className="space-y-6" data-testid="reviews">
      <div className="grid gap-6 sm:grid-cols-[12rem_1fr]">
        <div>
          <p className="tabular font-heading text-4xl font-bold text-primary-700">
            {avg.toFixed(1)}
          </p>
          <RatingStars value={avg} count={count} showCount={false} />
          <p className="mt-1 text-xs text-neutral-500">
            {count} review{count === 1 ? "" : "s"}
          </p>
        </div>
        <ul className="space-y-1.5" aria-label="Rating breakdown">
          {([5, 4, 3, 2, 1] as const).map((s) => (
            <li key={s} className="flex items-center gap-2 text-xs">
              <span className="tabular w-8">{s} star</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-primary-100">
                <span
                  className="block h-full bg-primary-500"
                  style={{ width: `${count ? (breakdown[s] / count) * 100 : 0}%` }}
                />
              </span>
              <span className="tabular w-6 text-right text-neutral-500">{breakdown[s]}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-center gap-2 text-sm">
        <span className="text-neutral-500">Sort:</span>
        {SORTS.map((s) => (
          <Link
            key={s.value}
            href={`/product/${slug}?rsort=${s.value}#product-tabs`}
            scroll={false}
            aria-current={sort === s.value}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold",
              sort === s.value ? "bg-primary-600 text-white" : "bg-primary-100 text-primary-700",
            )}
          >
            {s.label}
          </Link>
        ))}
      </div>

      <ul className="divide-y divide-border">
        {reviews.map((r) => (
          <li key={r.id} className="py-4">
            <div className="flex flex-wrap items-center gap-2">
              <RatingStars value={r.rating} showCount={false} />
              <h4 className="font-sans text-sm font-semibold text-neutral-900">{r.title}</h4>
            </div>
            <p className="mt-1 text-sm">{r.body}</p>
            <p className="mt-1 flex items-center gap-2 text-xs text-neutral-500">
              {r.author} ·{" "}
              {new Date(r.createdAt).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
              {r.isVerifiedBuyer && (
                <span className="flex items-center gap-1 font-medium text-primary-600">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Verified buyer
                </span>
              )}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
