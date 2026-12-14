import type { Metadata } from "next";
import Link from "next/link";
import { BatteryWarning, Check, RotateCcw } from "lucide-react";
import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ProductCard } from "@/components/catalog/product-card";
import { FinderWizard } from "@/components/guided/finder-wizard";
import { finderRequirement, recommend, type FinderInput } from "@/lib/battery-math";
import { parseFinderParams, type Answers } from "@/lib/guided/finder-params";
import { features } from "@/lib/features";
import { getWishlistProductIds, loadCatalog } from "@/server/catalog/queries";

export const metadata: Metadata = {
  title: "Battery Finder",
  description: "Answer a few questions and find the right lithium battery in 60 seconds.",
};

export default async function BatteryFinderPage({
  searchParams,
}: {
  searchParams: Promise<Answers>;
}) {
  const sp = await searchParams;
  const input = parseFinderParams(sp);

  return (
    <div className="container space-y-6 py-10">
      <header className="space-y-2">
        <h1 className="text-3xl">Battery Finder</h1>
        <p className="text-sm text-neutral-500">
          Not sure what you need? Find your battery in 60 seconds.
        </p>
      </header>
      {input ? (
        <Results input={input} />
      ) : sp.use === "OTHER" ? (
        <NoMatch
          title="Let's build it for you"
          description="Tell us about your application and our engineers will suggest a custom pack."
        />
      ) : (
        <FinderWizard />
      )}
    </div>
  );
}

const volts = (v: number) => Math.round(v * 10) / 10;

function customLink(input: FinderInput) {
  const need = finderRequirement(input);
  return `/pack-builder?${new URLSearchParams({
    v: String(need.voltageV),
    ah: String(need.capacityAh),
    a: String(need.currentA),
    ...(input.chemistry === "ANY" ? {} : { chem: input.chemistry }),
  })}`;
}

function Actions({ input }: { input?: FinderInput }) {
  return (
    <div className="flex flex-wrap justify-center gap-3">
      {features.packBuilder && input && (
        <Button asChild>
          <Link href={customLink(input)}>Build a custom pack with these specs</Link>
        </Button>
      )}
      <Button asChild variant="outline">
        <Link href="/contact">Talk to us</Link>
      </Button>
      <Button asChild variant="ghost">
        <Link href="/battery-finder">
          <RotateCcw className="h-4 w-4" aria-hidden /> Start again
        </Link>
      </Button>
    </div>
  );
}

function NoMatch({
  title,
  description,
  input,
}: {
  title: string;
  description: string;
  input?: FinderInput;
}) {
  return (
    <EmptyState
      icon={<BatteryWarning className="h-7 w-7" aria-hidden />}
      title={title}
      description={description}
      action={<Actions input={input} />}
    />
  );
}

async function Results({ input }: { input: FinderInput }) {
  const session = await auth();
  const [catalog, wishlist] = await Promise.all([
    loadCatalog(),
    getWishlistProductIds(session?.user?.id),
  ]);
  const need = finderRequirement(input);
  const matches = recommend(input, catalog);

  return (
    <>
      <section
        className="rounded-lg bg-primary-100 p-5"
        aria-labelledby="requirement-heading"
        data-testid="requirement"
      >
        <h2 id="requirement-heading" className="text-sm font-semibold text-primary-700">
          Your requirement
        </h2>
        <p className="tabular mt-1 font-heading text-2xl font-bold text-primary-700">
          You need ≈ {volts(need.voltageV)} V, {need.energyWh.toLocaleString("en-IN")} Wh (≈{" "}
          {Math.round(need.capacityAh)} Ah)
          {need.currentA > 0 && `, ${Math.round(need.currentA)} A continuous`}
        </p>
        {input.kind === "backup" && (
          <p className="mt-1 text-sm">
            For a {input.loadW} W load for {input.hours} h, including a 10% safety buffer.
          </p>
        )}
        {input.kind === "vehicle" && (
          <p className="mt-1 text-sm">
            For {input.rangeKm} km per charge with a {input.motorW} W motor, including a 10% safety
            buffer.
          </p>
        )}
      </section>

      {matches.length === 0 ? (
        <NoMatch
          title="No ready-made battery matches"
          description="Nothing in our catalogue covers this requirement, but we can build or quote it."
          input={input}
        />
      ) : (
        <>
          <section aria-labelledby="matches-heading">
            <h2 id="matches-heading" className="mb-4 text-2xl">
              Top {matches.length === 1 ? "match" : `${matches.length} matches`}
            </h2>
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {matches.map((m) => (
                <li key={m.product.id} className="flex flex-col gap-3" data-testid="finder-match">
                  {m.overBudget && (
                    <Badge variant="accent" className="self-start">
                      Slightly over budget
                    </Badge>
                  )}
                  <div className="flex-1">
                    <ProductCard
                      product={m.product}
                      wishlisted={wishlist.has(m.product.id)}
                      signedIn={!!session?.user}
                      returnTo="/battery-finder"
                    />
                  </div>
                  <div className="rounded-lg border border-border bg-white p-4">
                    <h3 className="font-sans text-sm font-semibold">Why this?</h3>
                    <ul className="mt-2 space-y-1 text-sm">
                      {m.reasons.map((r) => (
                        <li key={r} className="flex gap-2">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden />
                          {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
            </ol>
          </section>
          <Actions input={input} />
        </>
      )}
    </>
  );
}
