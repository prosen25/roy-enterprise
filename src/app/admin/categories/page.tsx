import type { Metadata } from "next";
import { AdminForm } from "@/components/admin/admin-form";
import { CheckField, PageHeader, panel, TextField } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { deleteCategoryAction, saveCategoryAction } from "@/server/actions/admin";
import { listCategories } from "@/server/admin/store";

export const metadata: Metadata = { title: "Categories — Admin" };

type Category = Awaited<ReturnType<typeof listCategories>>[number];

function CategoryForm({ category: c }: { category?: Category }) {
  return (
    <AdminForm
      action={saveCategoryAction}
      className="space-y-3"
      label={c?.name ?? "New category"}
      resetOnSuccess={!c}
    >
      <input type="hidden" name="id" value={c?.id ?? ""} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <TextField label="Name" name="name" defaultValue={c?.name} required />
        <TextField label="Slug" name="slug" defaultValue={c?.slug} required readOnly={!!c} />
        <TextField label="Icon name" name="icon" defaultValue={c?.icon ?? "Battery"} />
        <TextField
          label="Menu position"
          name="sortOrder"
          type="number"
          defaultValue={c?.sortOrder ?? 20}
          required
        />
        <TextField
          label="GST rate (%)"
          name="gstRatePct"
          type="number"
          defaultValue={c?.gstRatePct ?? 18}
          required
        />
      </div>
      <TextField label="Description" name="description" defaultValue={c?.description} required />
      <CheckField name="isActive" label="Active" defaultChecked={c?.isActive ?? true} />
      <Button type="submit" variant="secondary">
        {c ? "Save category" : "Add category"}
      </Button>
    </AdminForm>
  );
}

export default async function AdminCategoriesPage() {
  const categories = await listCategories();
  return (
    <div className="space-y-4">
      <PageHeader
        title="Categories"
        description="Inactive categories and their products are hidden from the shop."
      />
      {categories.map((c) => (
        <details key={c.id} className={panel}>
          <summary className="cursor-pointer text-sm font-semibold">
            {c.name} · {c._count.products} products{!c.isActive && " · inactive"}
          </summary>
          <div className="mt-4 space-y-3">
            <CategoryForm category={c} />
            {c._count.products === 0 && (
              <AdminForm action={deleteCategoryAction} confirm={`Delete ${c.name}?`}>
                <input type="hidden" name="id" value={c.id} />
                <Button type="submit" variant="danger" size="sm">
                  Delete category
                </Button>
              </AdminForm>
            )}
          </div>
        </details>
      ))}
      <details className={panel}>
        <summary className="cursor-pointer text-sm font-semibold">Add a category</summary>
        <div className="mt-4">
          <CategoryForm />
        </div>
      </details>
    </div>
  );
}
