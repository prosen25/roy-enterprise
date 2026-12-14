import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { auth } from "@/auth";
import { AdminSidebar } from "@/components/admin/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { features } from "@/lib/features";
import { isAdmin } from "@/lib/roles";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // The middleware already guards /admin; this is the second lock (NFR-04).
  if (!isAdmin((await auth())?.user?.role)) redirect("/account?denied=admin");
  const hidden = [
    ...(features.cart ? [] : ["/admin/orders"]),
    ...(features.packBuilder ? [] : ["/admin/pack-builder"]),
  ];
  return (
    <div className="container flex flex-col gap-6 py-6 lg:flex-row">
      <aside className="lg:w-52 lg:shrink-0">
        <AdminSidebar hidden={hidden} />
      </aside>
      <div className="min-w-0 flex-1 space-y-4">
        <form action="/admin/search" role="search" className="flex max-w-xl gap-2">
          <Input
            type="search"
            name="q"
            required
            minLength={2}
            aria-label="Search orders, products and customers"
            placeholder="Order number, SKU, product, name or email"
          />
          <Button type="submit" variant="secondary">
            <Search className="h-4 w-4" aria-hidden /> Search
          </Button>
        </form>
        {children}
      </div>
    </div>
  );
}
