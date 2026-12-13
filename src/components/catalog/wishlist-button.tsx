"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { toggleWishlist } from "@/server/actions/catalog";

/** Heart toggle (FR-CAT-08). Guests are sent to sign in and return to the page. */
export function WishlistButton({
  productId,
  name,
  initial,
  signedIn,
  returnTo,
  className,
}: {
  productId: string;
  name: string;
  initial: boolean;
  signedIn: boolean;
  returnTo: string;
  className?: string;
}) {
  const router = useRouter();
  const [active, setActive] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? `Remove ${name} from wishlist` : `Add ${name} to wishlist`}
      disabled={pending}
      onClick={() => {
        if (!signedIn) {
          router.push(`/login?callbackUrl=${encodeURIComponent(returnTo)}`);
          return;
        }
        const next = !active;
        setActive(next); // optimistic
        start(async () => {
          const res = await toggleWishlist(productId);
          if (!res.ok) {
            setActive(!next);
            toast.error("Could not update your wishlist.");
          } else {
            setActive(res.active);
            toast.success(res.active ? "Added to wishlist" : "Removed from wishlist");
          }
        });
      }}
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-full border border-border bg-white/90 hover:bg-primary-100",
        className,
      )}
    >
      <Heart
        className={cn("h-4 w-4", active ? "fill-red-500 text-red-500" : "text-neutral-900")}
        aria-hidden
      />
    </button>
  );
}
