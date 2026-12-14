"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BatteryCharging,
  Bell,
  Boxes,
  FolderTree,
  History,
  Inbox,
  Package,
  Settings,
  ShoppingBag,
  Star,
  Ticket,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  ["/admin", "Dashboard", BarChart3],
  ["/admin/orders", "Orders", ShoppingBag],
  ["/admin/products", "Products", Package],
  ["/admin/categories", "Categories", FolderTree],
  ["/admin/inventory", "Inventory", Boxes],
  ["/admin/pack-builder", "Pack Builder", BatteryCharging],
  ["/admin/coupons", "Coupons", Ticket],
  ["/admin/reviews", "Reviews", Star],
  ["/admin/enquiries", "Enquiries", Inbox],
  ["/admin/customers", "Customers", Users],
  ["/admin/notifications", "Notifications", Bell],
  ["/admin/audit-log", "Audit log", History],
  ["/admin/settings", "Settings", Settings],
] as const;

/** `hidden` lists the pages whose feature is switched off. */
export function AdminSidebar({ hidden }: { hidden: string[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="rounded-lg bg-primary-700 p-2 text-white shadow-card">
      <ul className="flex flex-wrap gap-1 lg:flex-col">
        {ITEMS.filter(([href]) => !hidden.includes(href)).map(([href, label, Icon]) => {
          const current = href === "/admin" ? path === href : path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold hover:bg-white/10",
                  current && "bg-white/15",
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
