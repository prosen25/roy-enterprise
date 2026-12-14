import type { Metadata } from "next";
import Link from "next/link";
import { AdminForm } from "@/components/admin/admin-form";
import { Filters, PageHeader, SelectField, Table, TextField } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/catalog/price";
import { bulkProductsAction } from "@/server/actions/admin";
import { listProducts } from "@/server/admin/products";
import { listCategories } from "@/server/admin/store";

export const metadata: Metadata = { title: "Products — Admin" };

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; status?: string }>;
}) {
  const f = await searchParams;
  const [products, categories] = await Promise.all([listProducts(f), listCategories()]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Products"
        description={`${products.length} shown.`}
        action={
          <Button asChild>
            <Link href="/admin/products/new">New product</Link>
          </Button>
        }
      />
      <Filters>
        <TextField label="Name or SKU" name="q" defaultValue={f.q} />
        <SelectField
          label="Category"
          name="category"
          defaultValue={f.category ?? ""}
          options={[["", "All categories"], ...categories.map((c) => [c.id, c.name] as const)]}
        />
        <SelectField
          label="State"
          name="status"
          defaultValue={f.status ?? ""}
          options={[
            ["", "All"],
            ["active", "Active"],
            ["inactive", "Inactive"],
          ]}
        />
      </Filters>

      <AdminForm action={bulkProductsAction} className="space-y-3" label="Products">
        <div className="flex gap-2">
          <Button type="submit" name="active" value="true" variant="secondary">
            Activate selected
          </Button>
          <Button type="submit" name="active" value="false" variant="outline">
            Deactivate selected
          </Button>
        </div>
        <Table label="Products" head={["Select", "Product", "Category", "Price", "Stock", "State"]}>
          {products.map((p) => (
            <tr key={p.id}>
              <td>
                <input
                  type="checkbox"
                  name="ids"
                  value={p.id}
                  aria-label={`Select ${p.name}`}
                  className="h-4 w-4 accent-primary-600"
                />
              </td>
              <td>
                <Link
                  href={`/admin/products/${p.id}`}
                  className="font-semibold text-primary-600 hover:underline"
                >
                  {p.name}
                </Link>
                <span className="block text-xs text-neutral-500">{p.sku}</span>
              </td>
              <td>{p.category.name}</td>
              <td className="tabular">{p.priceOnRequest ? "On request" : formatINR(p.price)}</td>
              <td className="tabular">{p.stock}</td>
              <td>
                <Badge variant={p.isActive ? "default" : "neutral"}>
                  {p.isActive ? "Active" : "Inactive"}
                </Badge>
              </td>
            </tr>
          ))}
        </Table>
      </AdminForm>
    </div>
  );
}
