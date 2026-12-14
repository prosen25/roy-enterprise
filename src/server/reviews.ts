import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/** The product's rating counts visible reviews only. */
export async function updateRating(tx: Prisma.TransactionClient, productId: string) {
  const agg = await tx.review.aggregate({
    where: { productId, isHidden: false },
    _avg: { rating: true },
    _count: { _all: true },
  });
  await tx.product.update({
    where: { id: productId },
    data: { ratingAvg: Number((agg._avg.rating ?? 0).toFixed(2)), ratingCount: agg._count._all },
  });
}

export type ReviewEligibility = "can-review" | "already-reviewed" | "not-purchased";

/** FR-CAT-09: verified buyers (a DELIVERED order with the product), once per product. */
export async function reviewEligibility(
  userId: string,
  productId: string,
): Promise<ReviewEligibility> {
  const existing = await prisma.review.findUnique({
    where: { productId_userId: { productId, userId } },
  });
  if (existing) return "already-reviewed";
  const delivered = await prisma.orderItem.findFirst({
    where: { productId, order: { userId, status: "DELIVERED" } },
    select: { id: true },
  });
  return delivered ? "can-review" : "not-purchased";
}

export async function createReview(
  userId: string,
  productId: string,
  data: { rating: number; title: string; body: string },
) {
  if ((await reviewEligibility(userId, productId)) !== "can-review")
    throw new Error("Not eligible to review this product.");
  await prisma.$transaction(async (tx) => {
    await tx.review.create({ data: { ...data, userId, productId, isVerifiedBuyer: true } });
    await updateRating(tx, productId);
  });
}
