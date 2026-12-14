import type { Metadata } from "next";
import Link from "next/link";
import { AdminForm } from "@/components/admin/admin-form";
import { CheckField, Filters, PageHeader, Table, TextField } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setStockAction } from "@/server/actions/admin";
import { listProducts } from "@/server/admin/products";

export const metadata: Metadata = { title: "Inventory — Admin" };

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; low?: string }>;
}) {
  const { q, low } = await searchParams;
  const products = await listProducts({ q, low: !!low });
  const query = new URLSearchParams({ ...(q ? { q } : {}), ...(low ? { low: "1" } : {}) });

  return (
    <div className="space-y-4">
      <PageHeader
        title="Inventory"
        description={`${products.length} shown. Restocking tells everyone waiting for the product.`}
        action={
          <Button asChild variant="outline">
            <a href={`/admin/inventory/export?${query}`}>Export CSV</a>
          </Button>
        }
      />
      <Filters>
        <TextField label="Name or SKU" name="q" defaultValue={q} />
        <CheckField name="low" value="1" label="Low stock only" defaultChecked={!!low} />
      </Filters>
      <Table label="Stock" head={["Product", "Threshold", "State", "Stock"]}>
        {products.map((p) => (
          <tr key={p.id}>
            <td>
              <Link
                href={`/admin/products/${p.id}`}
                className="font-semibold text-primary-600 hover:underline"
              >
                {p.name}
              </Link>
              <span className="block text-xs text-neutral-500">{p.sku}</span>
            </td>
            <td className="tabular">{p.lowStockThreshold}</td>
            <td>
              {p.stock <= 0 ? (
                <Badge variant="danger">Out of stock</Badge>
              ) : p.stock <= p.lowStockThreshold ? (
                <Badge variant="warning">Low</Badge>
              ) : (
                <Badge>OK</Badge>
              )}
            </td>
            <td>
              <AdminForm action={setStockAction} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="id" value={p.id} />
                <Input
                  type="number"
                  name="stock"
                  min={0}
                  required
                  defaultValue={p.stock}
                  aria-label={`Stock of ${p.name}`}
                  className="w-24"
                />
                <Button type="submit" size="sm" variant="secondary" aria-label={`Save ${p.name}`}>
                  Save
                </Button>
              </AdminForm>
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
