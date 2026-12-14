"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import { formatDateTime } from "@/lib/orders/format";
import { markAllReadAction } from "@/server/actions/account";

type Item = { id: string; title: string; link: string | null; createdAt: Date; unread: boolean };

/** FR-NTF-01: unread count, latest 8, mark all read. */
export function NotificationBell({ unread, items }: { unread: number; items: Item[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (e instanceof MouseEvent && box.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={box} className="sm:relative">
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="relative flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/10"
      >
        <Bell className="h-5 w-5" aria-hidden />
        {unread > 0 && (
          <span
            className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-accent px-1 text-[10px] font-bold leading-4 text-neutral-900"
            aria-hidden
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          className="absolute right-2 top-full z-50 w-[min(20rem,calc(100vw-1rem))] rounded-lg border border-border bg-white text-neutral-900 shadow-card sm:right-0 sm:mt-2"
          data-testid="notification-menu"
        >
          {items.length === 0 ? (
            <p className="p-4 text-sm">No notifications yet.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-border overflow-y-auto">
              {items.map((n) => (
                <li key={n.id} className={n.unread ? "bg-primary-100" : undefined}>
                  <Link
                    href={n.link ?? "/account/notifications"}
                    onClick={() => setOpen(false)}
                    className="block px-4 py-2 text-sm hover:underline"
                  >
                    {n.title}
                    <span className={`block text-xs ${n.unread ? "" : "text-neutral-500"}`}>
                      {formatDateTime(n.createdAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-between gap-2 border-t border-border px-4 py-2 text-xs font-semibold">
            <Link href="/account/notifications" onClick={() => setOpen(false)}>
              View all
            </Link>
            {unread > 0 && (
              <button type="button" onClick={() => void markAllReadAction()}>
                Mark all read
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
