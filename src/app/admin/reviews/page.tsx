import type { Metadata } from "next";
import Link from "next/link";
import { AdminForm } from "@/components/admin/admin-form";
import {
  Filters,
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pager,
  panel,
  SelectField,
  TextField,
} from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/orders/format";
import { prisma } from "@/lib/prisma";
import { reviewVisibilityAction } from "@/server/actions/admin";

export const metadata: Metadata = { title: "Reviews — Admin" };

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; show?: string; page?: string }>;
}) {
  const { q, show, page: p } = await searchParams;
  const like = { contains: q?.trim() ?? "", mode: "insensitive" as const };
  const where = {
    ...(q?.trim() ? { OR: [{ title: like }, { body: like }, { product: { name: like } }] } : {}),
    ...(show === "hidden" ? { isHidden: true } : {}),
  };
  const page = pageNumber(p);
  const [reviews, total] = await Promise.all([
    prisma.review.findMany({
      where,
      include: {
        product: { select: { name: true, slug: true } },
        user: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.review.count({ where }),
  ]);

  return (
    <div className="space-y-4">
      <PageHeader title="Reviews" description="Hidden reviews do not count towards the rating." />
      <Filters>
        <TextField label="Product or words" name="q" defaultValue={q} />
        <SelectField
          label="Show"
          name="show"
          defaultValue={show ?? ""}
          options={[
            ["", "All"],
            ["hidden", "Hidden only"],
          ]}
        />
      </Filters>
      <ul className="space-y-3">
        {reviews.map((r) => (
          <li key={r.id} className={`${panel} space-y-1 text-sm`} data-testid="admin-review">
            <p className="font-semibold">
              {r.rating}/5 · {r.title} {r.isHidden && <Badge variant="neutral">Hidden</Badge>}
            </p>
            <p>{r.body}</p>
            <p className="text-xs text-neutral-500">
              {r.user.name} on{" "}
              <Link href={`/product/${r.product.slug}`} className="underline">
                {r.product.name}
              </Link>{" "}
              · {formatDate(r.createdAt)}
            </p>
            <AdminForm action={reviewVisibilityAction}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="hidden" value={String(!r.isHidden)} />
              <Button type="submit" variant="outline" size="sm">
                {r.isHidden ? "Show review" : "Hide review"}
              </Button>
            </AdminForm>
          </li>
        ))}
      </ul>
      <Pager page={page} total={total} params={{ q, show }} />
    </div>
  );
}
