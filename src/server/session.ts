/** Request-bound helpers: who is shopping, and which cart is theirs. */
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { features } from "@/lib/features";
import { mergeCarts, type CartOwner } from "@/server/cart";

export const CART_COOKIE = "roy_cart";

/** P2 pages do not exist while FEATURE_CART is off (PLAN §2.2). */
export function requireCartFeature() {
  if (!features.cart) notFound();
}

/** A signed-in retail customer, or a redirect. Admins cannot shop (permission matrix §1.2). */
export async function requireCustomer(returnTo: string) {
  const session = await auth();
  if (!session?.user?.id) redirect(`/login?callbackUrl=${encodeURIComponent(returnTo)}`);
  if (session.user.role === "ADMIN") redirect("/admin");
  return session.user;
}

/** Signed-in customer id for server actions, or null. Never trust an id sent by the browser. */
export async function customerId(): Promise<string | null> {
  const session = await auth();
  return features.cart && session?.user?.role === "CUSTOMER" ? session.user.id : null;
}

/** Read-only: safe in server components, which cannot set cookies. */
export async function currentCartOwner(): Promise<CartOwner | null> {
  const session = await auth();
  if (session?.user?.id)
    return session.user.role === "CUSTOMER" ? { userId: session.user.id } : null;
  const anonymousId = (await cookies()).get(CART_COOKIE)?.value;
  return anonymousId ? { anonymousId } : null;
}

/** For server actions that add to the cart: a new guest gets a cookie. Null for admins. */
export async function cartOwnerForWrite(): Promise<CartOwner | null> {
  const existing = await currentCartOwner();
  if (existing) return existing;
  if ((await auth())?.user) return null;
  const anonymousId = crypto.randomUUID();
  (await cookies()).set(CART_COOKIE, anonymousId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return { anonymousId };
}

/** Called right after sign-in or sign-up (FR-CRT-05). */
export async function claimGuestCart(userId: string) {
  const jar = await cookies();
  const anonymousId = jar.get(CART_COOKIE)?.value;
  if (!anonymousId) return;
  await mergeCarts(anonymousId, userId);
  jar.delete(CART_COOKIE);
}
