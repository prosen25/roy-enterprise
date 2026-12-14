import type { Metadata } from "next";
import { AdminForm } from "@/components/admin/admin-form";
import { CheckField, PageHeader, panel, SelectField, TextField } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { istDay } from "@/lib/admin/metrics";
import { prisma } from "@/lib/prisma";
import { deleteCouponAction, saveCouponAction } from "@/server/actions/admin";

export const metadata: Metadata = { title: "Coupons — Admin" };

type Coupon = Awaited<ReturnType<typeof listCoupons>>[number];
type Categories = { slug: string; name: string }[];

const listCoupons = () =>
  prisma.coupon.findMany({
    include: { _count: { select: { redemptions: true } } },
    orderBy: { code: "asc" },
  });

function CouponForm({ coupon: c, categories }: { coupon?: Coupon; categories: Categories }) {
  const number = (name: string, label: string, value?: number | null, required = false) => (
    <TextField
      label={label}
      name={name}
      type="number"
      min={1}
      defaultValue={value ?? ""}
      required={required}
    />
  );
  return (
    <AdminForm
      action={saveCouponAction}
      className="space-y-3"
      label={c ? `Coupon ${c.code}` : "New coupon"}
      resetOnSuccess={!c}
    >
      <input type="hidden" name="id" value={c?.id ?? ""} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <TextField label="Code" name="code" defaultValue={c?.code} required />
        <SelectField
          label="Type"
          name="type"
          defaultValue={c?.type ?? "PERCENT"}
          options={[
            ["PERCENT", "Percent off"],
            ["FLAT", "Rupees off"],
          ]}
        />
        {number("value", "Value (% or ₹)", c?.value, true)}
        {number("maxDiscount", "Largest discount (₹)", c?.maxDiscount)}
        {number("minOrder", "Minimum order (₹)", c?.minOrder)}
        {number("usageLimit", "Total uses", c?.usageLimit)}
        {number("perUserLimit", "Uses per customer", c?.perUserLimit ?? 1, true)}
        <TextField
          label="Valid from"
          name="validFrom"
          type="date"
          required
          defaultValue={istDay(c?.validFrom ?? new Date())}
        />
        <TextField
          label="Valid to"
          name="validTo"
          type="date"
          required
          defaultValue={c ? istDay(c.validTo) : ""}
        />
        <SelectField
          label="Category"
          name="categorySlug"
          defaultValue={c?.categorySlug ?? ""}
          options={[["", "Whole cart"], ...categories.map((x) => [x.slug, x.name] as const)]}
        />
      </div>
      <div className="flex flex-wrap gap-6">
        <CheckField name="isActive" label="Active" defaultChecked={c?.isActive ?? true} />
        <CheckField
          name="firstOrderOnly"
          label="First order only"
          defaultChecked={c?.firstOrderOnly}
        />
        <CheckField name="b2bOnly" label="Business only" defaultChecked={c?.b2bOnly} />
      </div>
      <Button type="submit" variant="secondary">
        {c ? "Save coupon" : "Create coupon"}
      </Button>
    </AdminForm>
  );
}

export default async function AdminCouponsPage() {
  const [coupons, categories] = await Promise.all([
    listCoupons(),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  return (
    <div className="space-y-4">
      <PageHeader title="Coupons" description="Dates are whole days, India time." />
      <details className={panel}>
        <summary className="cursor-pointer text-sm font-semibold">Create a coupon</summary>
        <div className="mt-4">
          <CouponForm categories={categories} />
        </div>
      </details>
      {coupons.map((c) => (
        <details key={c.id} className={panel}>
          <summary className="cursor-pointer text-sm font-semibold">
            {c.code} · {c.type === "PERCENT" ? `${c.value}%` : `₹${c.value}`} · used{" "}
            {c._count.redemptions}
            {!c.isActive && " · inactive"}
            {c.validTo < new Date() && " · expired"}
          </summary>
          <div className="mt-4 space-y-3">
            <CouponForm coupon={c} categories={categories} />
            {c._count.redemptions === 0 && (
              <AdminForm action={deleteCouponAction} confirm={`Delete ${c.code}?`}>
                <input type="hidden" name="id" value={c.id} />
                <Button type="submit" variant="danger" size="sm">
                  Delete coupon
                </Button>
              </AdminForm>
            )}
          </div>
        </details>
      ))}
    </div>
  );
}
