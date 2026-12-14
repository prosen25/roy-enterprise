import Link from "next/link";
import { Heart, Search, ShoppingCart, User } from "lucide-react";
import { HeaderSearch } from "@/components/layout/header-search";
import { MegaMenu } from "@/components/layout/mega-menu";
import { navCategories } from "@/server/catalog/nav";
import { auth } from "@/auth";
import { features } from "@/lib/features";
import { prisma } from "@/lib/prisma";
import { cartCount } from "@/server/cart";
import { currentCartOwner } from "@/server/session";
import { NotificationBell } from "@/components/layout/notification-bell";
import { logoutAction } from "@/server/actions/auth";
import { Logo } from "@/components/layout/logo";
import { MobileMenu } from "@/components/layout/mobile-menu";
import { CROWDED_OUT, navLinks } from "@/components/layout/nav-links";

async function loadNotifications(userId: string) {
  const [unread, rows] = await Promise.all([
    prisma.notification.count({ where: { userId, readAt: null } }),
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
  return {
    unread,
    items: rows.map((n) => ({
      id: n.id,
      title: n.title,
      link: n.link,
      createdAt: n.createdAt,
      unread: !n.readAt,
    })),
  };
}

export async function Header() {
  const session = await auth();
  const user = session?.user;
  const isAdmin = user?.role === "ADMIN";
  const links = navLinks(features.packBuilder).filter(
    (l) => !features.packBuilder || !CROWDED_OUT.includes(l.href),
  );
  const categories = await navCategories();
  const count = features.cart ? await cartCount(await currentCartOwner()) : 0;
  const bell = features.cart && user && !isAdmin ? await loadNotifications(user.id) : null;

  return (
    <header className="sticky top-0 z-40 bg-primary-700 text-white shadow-card">
      <div className="container relative flex h-16 items-center gap-2 sm:gap-4">
        <Logo light />

        <nav aria-label="Primary" className="ml-4 hidden items-center lg:flex">
          <MegaMenu categories={categories} />
          <ul className="flex items-center gap-1">
            {links.map((l) => (
              // The header only has room for every link on wide screens; the footer has the rest.
              <li key={l.href} className={l.wideOnly ? "hidden xl:block" : undefined}>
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

        <HeaderSearch />

        <div className="ml-auto flex items-center sm:gap-1 lg:ml-0">
          <Link
            href="/search"
            aria-label="Search"
            className="flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/10 lg:hidden"
          >
            <Search className="h-5 w-5" aria-hidden />
          </Link>
          <Link
            href="/account/wishlist"
            aria-label="Wishlist"
            className="hidden h-10 w-10 items-center justify-center rounded-md hover:bg-white/10 sm:flex"
          >
            <Heart className="h-5 w-5" aria-hidden />
          </Link>
          {bell && <NotificationBell {...bell} />}
          {user ? (
            <>
              <Link
                href={isAdmin ? "/admin" : "/account"}
                className="flex h-10 items-center gap-2 rounded-md px-2 text-sm font-medium hover:bg-white/10 sm:px-3"
              >
                <User className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline" data-testid="header-user">
                  {user.name ?? user.email}
                </span>
                <span className="sr-only sm:hidden">Account</span>
              </Link>
              <form action={logoutAction} className="hidden sm:block">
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
              aria-label={count ? `Cart, ${count} item${count === 1 ? "" : "s"}` : "Cart"}
              className="relative flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/10"
            >
              <ShoppingCart className="h-5 w-5" aria-hidden />
              {count > 0 && (
                <span
                  className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] font-bold leading-4 text-neutral-900"
                  data-testid="cart-count"
                  aria-hidden
                >
                  {count > 99 ? "99+" : count}
                </span>
              )}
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
          <MobileMenu
            categories={categories}
            packBuilder={features.packBuilder}
            signedIn={!!user}
          />
        </div>
      </div>
    </header>
  );
}
