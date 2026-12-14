import Link from "next/link";
import { BoughtTogether } from "@/components/guided/bought-together";
import { CompatPicker } from "@/components/guided/compat-picker";
import { CompatVerdict } from "@/components/guided/compat-verdict";
import {
  boughtTogether,
  pairings,
  productKind,
  type Pairing,
  type ProductKind,
} from "@/lib/battery-math";
import type { CatalogProduct } from "@/lib/catalog/types";
import { loadCatalog } from "@/server/catalog/queries";
import { getCompatRules } from "@/server/catalog/compat";

const GROUPS: Record<ProductKind, string> = {
  pack: "Batteries",
  charger: "Chargers",
  bms: "BMS",
  controller: "Controllers",
  motor: "Motor kits",
  cell: "Cells",
  holder: "Cell holders",
  strip: "Nickel strip",
  other: "Accessories",
};

function PairList({ items }: { items: Pairing<CatalogProduct>[] }) {
  return (
    <ul className="space-y-2">
      {items.map(({ product, result }) => (
        <li key={product.id} className="rounded-lg border border-border bg-white p-3">
          <Link
            href={`/product/${product.slug}`}
            className="text-sm font-semibold text-primary-600 hover:underline"
          >
            {product.name}
          </Link>
          <CompatVerdict result={result} />
        </li>
      ))}
    </ul>
  );
}

/** Product-page compatibility: what fits, a battery picker and "bought together" (SPEC §6.4). */
export async function CompatSection({
  product,
  showCart,
}: {
  product: CatalogProduct;
  showCart: boolean;
}) {
  const [catalog, rules] = await Promise.all([loadCatalog(), getCompatRules()]);
  const all = pairings(product, catalog, rules);
  if (!all.length) return null;

  const kind = productKind(product);
  const fits = all.filter((x) => x.result.status !== "no");
  const groups = (Object.keys(GROUPS) as ProductKind[])
    .map((k) => ({ kind: k, items: fits.filter((x) => productKind(x.product) === k) }))
    .filter((g) => g.items.length);
  const badChargers =
    kind === "pack"
      ? all.filter((x) => x.result.status === "no" && productKind(x.product) === "charger")
      : [];
  // The picker is for parts bought to go with a battery.
  const batteries = ["charger", "bms", "controller", "motor"].includes(kind)
    ? all
        .filter((x) => productKind(x.product) === "pack")
        .map((x) => ({ id: x.product.id, name: x.product.name, result: x.result }))
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];

  const extras = boughtTogether(product, catalog, rules).filter((p) => !p.priceOnRequest);
  const bundle =
    showCart && product.stock > 0 && !product.priceOnRequest && extras.length
      ? [product, ...extras].map((p) => ({
          id: p.id,
          slug: p.slug,
          name: p.name,
          price: p.price,
          image: p.images[0] ?? null,
        }))
      : [];

  return (
    <div className="mt-10 space-y-10">
      {bundle.length > 0 && <BoughtTogether key={product.id} items={bundle} />}

      <section aria-labelledby="compat-heading" data-testid="compatible-with">
        <h2 id="compat-heading" className="mb-3 text-2xl">
          Compatible with
        </h2>
        {batteries.length > 0 && (
          <div className="mb-4 max-w-2xl">
            <CompatPicker key={product.id} options={batteries} />
          </div>
        )}
        {groups.length === 0 ? (
          <p className="text-sm text-neutral-500">
            Nothing in the catalogue is a match.{" "}
            <Link href="/contact" className="font-semibold text-primary-600 underline">
              Talk to us
            </Link>
            .
          </p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {groups.map((g) => (
              <div key={g.kind}>
                <h3 className="mb-2 font-sans text-sm font-semibold">{GROUPS[g.kind]}</h3>
                <PairList items={g.items} />
              </div>
            ))}
          </div>
        )}
        {badChargers.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold text-primary-600">
              Chargers that do not fit ({badChargers.length})
            </summary>
            <div className="mt-2 max-w-2xl">
              <PairList items={badChargers} />
            </div>
          </details>
        )}
      </section>
    </div>
  );
}
