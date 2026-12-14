import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { PackBuilder } from "@/components/builder/pack-builder";
import { specFromQuery } from "@/lib/builder/params";
import { features } from "@/lib/features";
import { loadBuilder } from "@/server/builder";

export const metadata: Metadata = {
  title: "Custom Pack Builder",
  description: "Design a lithium battery pack: cell, voltage, capacity, BMS, casing and connector.",
};

export default async function PackBuilderPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!features.packBuilder) notFound();
  const query = await searchParams;
  const [{ cells, pricing }, session] = await Promise.all([loadBuilder(), auth()]);

  return (
    <div className="container space-y-6 py-10">
      <header className="space-y-2">
        <h1 className="text-3xl">Custom Pack Builder</h1>
        <p className="text-sm text-neutral-500">
          Design your battery pack and see voltage, range of current, weight and price as you go.
        </p>
      </header>
      <PackBuilder
        cells={cells}
        pricing={pricing}
        initial={specFromQuery(query, cells, pricing)}
        signedIn={session?.user?.role === "CUSTOMER"}
        isAdmin={session?.user?.role === "ADMIN"}
        quotesEnabled={features.quotes}
      />
    </div>
  );
}
