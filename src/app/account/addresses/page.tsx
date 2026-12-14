import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { AddressForm } from "@/components/checkout/address-form";
import { prisma } from "@/lib/prisma";
import { deleteAddressAction, setDefaultAddressAction } from "@/server/actions/checkout";
import { requireCartFeature, requireCustomer } from "@/server/session";

export const metadata: Metadata = { title: "My addresses" };

export default async function AddressesPage() {
  requireCartFeature();
  const user = await requireCustomer("/account/addresses");
  const addresses = await prisma.address.findMany({
    where: { userId: user.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });
  return (
    <div className="container max-w-3xl space-y-6 py-10">
      <h1 className="text-3xl">My addresses</h1>
      <ul className="space-y-3" data-testid="address-list">
        {addresses.map((a) => (
          <li
            key={a.id}
            className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-white p-4 text-sm shadow-card"
          >
            <p>
              <strong>{a.label}</strong>
              {a.isDefault && <span className="ml-2 text-xs text-primary-600">Default</span>}
              <br />
              {a.name}, {a.phone}
              <br />
              {[a.line1, a.line2, a.city, a.state].filter(Boolean).join(", ")} {a.pincode}
              {a.gstin && <span className="block">GSTIN {a.gstin}</span>}
            </p>
            <div className="flex gap-2">
              {!a.isDefault && (
                <form action={setDefaultAddressAction.bind(null, a.id)}>
                  <Button variant="link" size="sm" type="submit">
                    Make default
                  </Button>
                </form>
              )}
              <form action={deleteAddressAction.bind(null, a.id)}>
                <Button variant="link" size="sm" type="submit" aria-label={`Delete ${a.label}`}>
                  Delete
                </Button>
              </form>
            </div>
          </li>
        ))}
      </ul>
      {addresses.length === 0 && <p className="text-sm text-neutral-500">No addresses yet.</p>}
      <section className="rounded-lg border border-border bg-white p-5 shadow-card">
        <h2 className="mb-3 text-lg">Add an address</h2>
        <AddressForm />
      </section>
    </div>
  );
}
