import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { CellForm, PricingForm } from "@/components/builder/admin-forms";
import { features } from "@/lib/features";
import { formatINR } from "@/lib/catalog/price";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/roles";
import { getPricing, toCell } from "@/server/builder";

export const metadata: Metadata = { title: "Pack Builder pricing" };

const panel = "rounded-lg border border-border bg-white p-5 shadow-card";

export default async function AdminPackBuilderPage() {
  if (!features.packBuilder) notFound();
  if (!isAdmin((await auth())?.user?.role)) redirect("/account?denied=admin");
  const [rows, pricing] = await Promise.all([
    prisma.builderCellOption.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    getPricing(),
  ]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl">Pack Builder pricing</h1>
        <p className="text-sm text-neutral-500">
          Changes apply at once, including to packs already in carts. Placed orders keep their
          price.
        </p>
      </header>

      <section className={panel}>
        <h2 className="mb-4 text-xl">Price inputs</h2>
        <PricingForm key={JSON.stringify(pricing)} pricing={pricing} />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Cell options</h2>
        {rows.map((r) => (
          <details key={r.id} className={panel}>
            <summary className="cursor-pointer text-sm font-semibold">
              {r.name} · {formatINR(r.costRupees)} per cell{!r.isActive && " · not offered"}
            </summary>
            <div className="mt-4">
              <CellForm
                key={r.updatedAt.getTime()}
                cell={{ ...toCell(r), id: r.id, isActive: r.isActive }}
              />
            </div>
          </details>
        ))}
        <details className={panel}>
          <summary className="cursor-pointer text-sm font-semibold">Add a cell option</summary>
          <div className="mt-4">
            <CellForm />
          </div>
        </details>
      </section>
    </div>
  );
}
