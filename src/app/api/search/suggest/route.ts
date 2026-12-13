import { NextResponse } from "next/server";
import { getSuggestions } from "@/server/catalog/queries";

export const dynamic = "force-dynamic";

/** Autocomplete for the header search (FR-SRCH-01). */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 80) ?? "";
  if (q.length < 2) return NextResponse.json({ products: [], categories: [], articles: [] });
  return NextResponse.json(await getSuggestions(q));
}
