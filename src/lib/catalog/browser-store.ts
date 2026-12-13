"use client";

import { useSyncExternalStore } from "react";

/**
 * Tiny localStorage-backed list store shared by the compare tray and "recently viewed".
 * Same-tab updates notify via a custom event; other tabs via the native `storage` event.
 */
export type StoredItem = { slug: string; name: string; image: string | null };

const EMPTY: StoredItem[] = [];

export function createListStore(key: string, max: number) {
  let cache: { raw: string | null; value: StoredItem[] } = { raw: null, value: EMPTY };
  const event = `roy:${key}`;

  function read(): StoredItem[] {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      return EMPTY;
    }
    if (raw === cache.raw) return cache.value;
    let value: StoredItem[] = EMPTY;
    try {
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed))
        value = parsed
          .filter((x) => x && typeof x.slug === "string" && typeof x.name === "string")
          .slice(0, max);
    } catch {
      value = EMPTY;
    }
    cache = { raw, value };
    return value;
  }

  function write(items: StoredItem[]) {
    try {
      window.localStorage.setItem(key, JSON.stringify(items.slice(0, max)));
    } catch {
      /* private mode or quota: ignore */
    }
    window.dispatchEvent(new Event(event));
  }

  function subscribe(cb: () => void) {
    window.addEventListener(event, cb);
    window.addEventListener("storage", cb);
    return () => {
      window.removeEventListener(event, cb);
      window.removeEventListener("storage", cb);
    };
  }

  return {
    max,
    use: () => useSyncExternalStore(subscribe, read, () => EMPTY),
    get: read,
    add(item: StoredItem) {
      const cur = read();
      if (cur.some((c) => c.slug === item.slug) || cur.length >= max) return false;
      write([...cur, item]);
      return true;
    },
    /** Move to the front (most recent first), de-duplicated. */
    touch(item: StoredItem) {
      write([item, ...read().filter((c) => c.slug !== item.slug)]);
    },
    remove(slug: string) {
      write(read().filter((c) => c.slug !== slug));
    },
    clear: () => write([]),
  };
}

export const compareStore = createListStore("roy.compare", 4);
export const recentStore = createListStore("roy.recent", 8);
