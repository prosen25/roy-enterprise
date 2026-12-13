import Link from "next/link";
import { LayoutDashboard } from "lucide-react";

// Sidebar entries for later phases are added as modules ship (P5+).
const ADMIN_NAV = [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard }] as const;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container flex flex-col gap-6 py-8 lg:flex-row">
      <aside className="lg:w-56 lg:shrink-0">
        <nav
          aria-label="Admin"
          className="rounded-lg border border-border bg-white p-2 shadow-card"
        >
          <ul>
            {ADMIN_NAV.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-100"
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
