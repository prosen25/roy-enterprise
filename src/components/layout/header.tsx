import Link from "next/link";
import { Search, ShoppingCart, User } from "lucide-react";
import { auth } from "@/auth";
import { features } from "@/lib/features";
import { logoutAction } from "@/server/actions/auth";
import { Logo } from "@/components/layout/logo";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { NAV_LINKS } from "@/components/layout/nav-links";

export async function Header() {
  const session = await auth();
  const user = session?.user;
  const isAdmin = user?.role === "ADMIN";

  return (
    <header className="sticky top-0 z-40 bg-primary-700 text-white shadow-card">
      <div className="container relative flex h-16 items-center gap-4">
        <Logo light />

        <nav aria-label="Primary" className="ml-4 hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="rounded-md px-3 py-2 text-sm font-medium hover:bg-white/10"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Placeholder search; real search arrives in P1 (FR-SRCH). */}
        <form
          role="search"
          className="ml-auto hidden max-w-xs flex-1 lg:block"
          action="#"
          aria-label="Site search"
        >
          <label htmlFor="header-search" className="sr-only">
            Search products
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-500"
              aria-hidden
            />
            <input
              id="header-search"
              type="search"
              disabled
              placeholder="Search products (coming soon)"
              className="h-9 w-full rounded-md bg-white pl-9 pr-3 text-sm text-neutral-900 placeholder:text-neutral-500 disabled:cursor-not-allowed"
            />
          </div>
        </form>

        <div className="ml-auto flex items-center gap-1 lg:ml-0">
          {user ? (
            <>
              <Link
                href={isAdmin ? "/admin" : "/account"}
                className="flex h-10 items-center gap-2 rounded-md px-3 text-sm font-medium hover:bg-white/10"
              >
                <User className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline" data-testid="header-user">
                  {user.name ?? user.email}
                </span>
                <span className="sr-only sm:hidden">Account</span>
              </Link>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="h-10 rounded-md px-3 text-sm font-medium hover:bg-white/10"
                >
                  Log out
                </button>
              </form>
            </>
          ) : (
            <Link
              href="/login"
              className="flex h-10 items-center gap-2 rounded-md px-3 text-sm font-medium hover:bg-white/10"
            >
              <User className="h-4 w-4" aria-hidden />
              Log in
            </Link>
          )}

          {features.cart ? (
            <Link
              href="/cart"
              aria-label="Cart"
              className="flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/10"
            >
              <ShoppingCart className="h-5 w-5" aria-hidden />
            </Link>
          ) : (
            <span
              aria-disabled="true"
              title="Cart is coming soon"
              className="flex h-10 w-10 cursor-not-allowed items-center justify-center rounded-md opacity-60"
            >
              <ShoppingCart className="h-5 w-5" aria-hidden />
              <span className="sr-only">Cart (coming soon)</span>
            </span>
          )}
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
