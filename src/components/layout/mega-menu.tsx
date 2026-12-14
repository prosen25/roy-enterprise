"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { APPLICATIONS, APPLICATION_META, type CategoryNav } from "@/lib/catalog/taxonomy";

/** Desktop mega-menu (FR-CAT-01): categories with sub-links, plus "Shop by application". */
export function MegaMenu({ categories }: { categories: CategoryNav[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  return (
    <div ref={root} className="hidden lg:block">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mega-menu"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium hover:bg-white/10"
      >
        Shop{" "}
        <ChevronDown
          className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open && (
        <div
          id="mega-menu"
          className="absolute inset-x-0 top-full border-t border-white/10 bg-white text-neutral-900 shadow-card"
        >
          <div className="container grid gap-8 py-6 lg:grid-cols-[1fr_16rem]">
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4" aria-label="Categories">
              {categories.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/shop/${c.slug}`}
                    className="font-heading text-sm font-bold text-primary-700 hover:underline"
                  >
                    {c.name}
                  </Link>
                  <ul className="mt-1.5 space-y-1">
                    {c.links.map((l) => (
                      <li key={l.label}>
                        <Link
                          href={`/shop/${c.slug}?${l.query}`}
                          className="text-sm text-neutral-900 hover:text-primary-600"
                        >
                          {l.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
            <div className="rounded-lg bg-primary-100 p-4">
              <p className="font-heading text-sm font-bold text-primary-700">Shop by application</p>
              <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                {APPLICATIONS.map((a) => (
                  <li key={a}>
                    <Link
                      href={`/applications/${APPLICATION_META[a].slug}`}
                      className="text-sm hover:text-primary-600 hover:underline"
                    >
                      {APPLICATION_META[a].label}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href="/shop"
                className="mt-3 inline-block text-sm font-semibold text-primary-600 underline"
              >
                View all products
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
