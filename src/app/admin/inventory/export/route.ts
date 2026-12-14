import { auth } from "@/auth";
import { toCsv } from "@/lib/admin/csv";
import { isAdmin } from "@/lib/roles";
import { listProducts } from "@/server/admin/products";

export async function GET(req: Request) {
  if (!isAdmin((await auth())?.user?.role)) return new Response("Not found", { status: 404 });
  const q = new URL(req.url).searchParams;
  const products = await listProducts({ q: q.get("q") ?? undefined, low: !!q.get("low") });
  const csv = toCsv([
    ["SKU", "Name", "Category", "Stock", "Low-stock threshold", "Active"],
    ...products.map((p) => [
      p.sku,
      p.name,
      p.category.name,
      p.stock,
      p.lowStockThreshold,
      p.isActive ? "yes" : "no",
    ]),
  ]);
  // The byte-order mark lets Excel read the text as UTF-8.
  return new Response(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="inventory.csv"',
    },
  });
}
