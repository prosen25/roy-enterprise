"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { navLinks } from "@/components/layout/nav-links";
import type { CategoryNav } from "@/lib/catalog/taxonomy";
import { logoutAction } from "@/server/actions/auth";

export function MobileMenu({
  signedIn,
  packBuilder,
  categories,
}: {
  signedIn: boolean;
  packBuilder: boolean;
  categories: CategoryNav[];
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const item = "block rounded-md px-2 py-3 text-base font-medium text-white hover:bg-white/10";
  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        className="flex h-10 w-10 items-center justify-center rounded-md text-white hover:bg-white/10"
      >
        {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
      </button>
      {open && (
        <nav
          id="mobile-menu"
          aria-label="Mobile"
          className="absolute inset-x-0 top-full max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-white/10 bg-primary-700 px-4 pb-4 shadow-card"
        >
          <details>
            <summary className={`${item} cursor-pointer`}>Shop</summary>
            <ul className="mb-2 ml-3 border-l border-white/20 pl-3">
              <li>
                <Link href="/shop" onClick={close} className="block py-2 text-sm text-white">
                  All products
                </Link>
              </li>
              {categories.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/shop/${c.slug}`}
                    onClick={close}
                    className="block py-2 text-sm text-white/90"
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
          <ul className="flex flex-col">
            {navLinks(packBuilder).map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={close} className={item}>
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/account/wishlist" onClick={close} className={item}>
                Wishlist
              </Link>
            </li>
            {signedIn && (
              // Narrow phones have no room for this in the header bar.
              <li className="sm:hidden">
                <form action={logoutAction}>
                  <button type="submit" className={`${item} w-full text-left`}>
                    Log out
                  </button>
                </form>
              </li>
            )}
          </ul>
        </nav>
      )}
    </div>
  );
}
