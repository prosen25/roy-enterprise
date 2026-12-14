import type { Metadata } from "next";
import { AdminForm } from "@/components/admin/admin-form";
import { PageHeader, panel, TextField } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { saveSettingsAction } from "@/server/actions/admin";
import { listCategories } from "@/server/admin/store";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Settings — Admin" };

export default async function AdminSettingsPage() {
  const [s, categories] = await Promise.all([getSettings(), listCategories()]);
  const rupees = (name: string, label: string, value: number) => (
    <TextField label={label} name={name} type="number" min={0} required defaultValue={value} />
  );
  const grid = "grid gap-3 sm:grid-cols-2";

  return (
    <div className="space-y-4">
      <PageHeader title="Settings" description="Changes apply to the next cart total." />
      <AdminForm action={saveSettingsAction} className="space-y-4" label="Store settings">
        <section className={panel}>
          <h2 className="mb-3 text-lg">Shipping and payment</h2>
          <div className={grid}>
            {rupees("flatShippingFee", "Shipping fee (₹)", s.flatShippingFee)}
            {rupees("freeShippingThreshold", "Free shipping from (₹)", s.freeShippingThreshold)}
            {rupees("hazmatFee", "Hazmat handling fee (₹)", s.hazmatFee)}
            {rupees("codLimit", "Cash on Delivery limit (₹)", s.codLimit)}
          </div>
        </section>
        <section className={panel}>
          <h2 className="mb-3 text-lg">Tax</h2>
          <div className={grid}>
            <TextField
              label="Roy's state (CGST + SGST within it)"
              name="companyState"
              required
              defaultValue={s.companyState}
            />
            <TextField
              label="GST on fees (%)"
              name="defaultGstRatePct"
              type="number"
              required
              defaultValue={s.defaultGstRatePct}
            />
          </div>
          <h3 className="mb-2 mt-4 text-sm font-semibold">GST rate by category (%)</h3>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {categories.map((c) => (
              <TextField
                key={c.id}
                label={c.name}
                name={`gst:${c.id}`}
                type="number"
                required
                defaultValue={c.gstRatePct}
              />
            ))}
          </div>
        </section>
        <section className={panel}>
          <h2 className="mb-1 text-lg">Green Credits rules</h2>
          <p className="text-sm text-neutral-500">Arrive with the after-sales programme.</p>
        </section>
        <Button type="submit">Save settings</Button>
      </AdminForm>
    </div>
  );
}
