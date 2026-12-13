"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search } from "lucide-react";
import { formatINR } from "@/lib/catalog/price";

type Suggestions = {
  products: { slug: string; name: string; price: number; priceOnRequest: boolean }[];
  categories: { slug: string; name: string }[];
  articles: { slug: string; title: string }[];
};

/** Header search with autocomplete after 2 characters, debounced 200 ms (FR-SRCH-01). */
export function HeaderSearch() {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState("");
  const [data, setData] = useState<Suggestions | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setData(null);
      return;
    }
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(term)}`, {
          signal: ctl.signal,
        });
        if (res.ok) {
          setData(await res.json());
          setOpen(true);
          setActive(-1);
        }
      } catch {
        /* aborted or offline */
      }
    }, 200);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  // Flat list of links so arrow keys can walk across the three groups.
  const links = data
    ? [
        ...data.products.map((p) => ({
          href: `/product/${p.slug}`,
          label: p.name,
          hint: p.priceOnRequest ? "On request" : formatINR(p.price),
          group: "Products",
        })),
        ...data.categories.map((c) => ({
          href: `/shop/${c.slug}`,
          label: c.name,
          hint: "Category",
          group: "Categories",
        })),
        ...data.articles.map((a) => ({
          href: `/learn/${a.slug}`,
          label: a.title,
          hint: "Article",
          group: "Articles",
        })),
      ]
    : [];

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") setOpen(false);
    else if (e.key === "ArrowDown" && links.length) {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a + 1) % links.length);
    } else if (e.key === "ArrowUp" && links.length) {
      e.preventDefault();
      setActive((a) => (a <= 0 ? links.length - 1 : a - 1));
    } else if (e.key === "Enter" && active >= 0 && links[active]) {
      e.preventDefault();
      setOpen(false);
      router.push(links[active].href);
    }
  }

  return (
    <form
      ref={box}
      role="search"
      action="/search"
      aria-label="Site search"
      className="relative ml-auto hidden max-w-sm flex-1 lg:block"
      onSubmit={() => setOpen(false)}
    >
      <label htmlFor="header-search" className="sr-only">
        Search products
      </label>
      <Search
        className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-500"
        aria-hidden
      />
      <input
        id="header-search"
        name="q"
        type="search"
        autoComplete="off"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => data && setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search e.g. 48v 30ah lfp"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        className="h-9 w-full rounded-md bg-white pl-9 pr-3 text-sm text-neutral-900 placeholder:text-neutral-500"
      />
      {open && data && (
        <div
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-lg bg-white text-neutral-900 shadow-card ring-1 ring-border"
          data-testid="search-suggestions"
        >
          {links.length === 0 ? (
            <p className="p-3 text-sm text-neutral-500">No suggestions. Press Enter to search.</p>
          ) : (
            links.map((l, i) => (
              <div key={l.href}>
                {(i === 0 || links[i - 1]?.group !== l.group) && (
                  <p className="bg-neutral-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                    {l.group}
                  </p>
                )}
                <Link
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className={`flex items-center justify-between gap-3 px-3 py-2 text-sm ${i === active ? "bg-primary-100" : "hover:bg-primary-100"}`}
                >
                  <span className="truncate">{l.label}</span>
                  <span className="tabular shrink-0 text-xs text-neutral-500">{l.hint}</span>
                </Link>
              </div>
            ))
          )}
          <Link
            href={`/search?q=${encodeURIComponent(q.trim())}`}
            onClick={() => setOpen(false)}
            className="block border-t border-border px-3 py-2 text-sm font-semibold text-primary-600 hover:bg-primary-100"
          >
            See all results for “{q.trim()}”
          </Link>
        </div>
      )}
    </form>
  );
}
