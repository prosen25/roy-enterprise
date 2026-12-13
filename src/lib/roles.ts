/**
 * Role guard helpers. B2B roles are added in P6; keep this the single place that decides access.
 */
export type Role = "CUSTOMER" | "ADMIN";

export function isAdmin(role: string | null | undefined): boolean {
  return role === "ADMIN";
}

/** Path-prefix access rules used by middleware. Returns the redirect target, or null if allowed. */
export function guardPath(
  pathname: string,
  role: string | null | undefined,
): { redirect: string } | null {
  const signedIn = !!role;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!signedIn) return { redirect: `/login?callbackUrl=${encodeURIComponent(pathname)}` };
    if (!isAdmin(role)) return { redirect: "/account?denied=admin" };
  }
  if (pathname === "/account" || pathname.startsWith("/account/")) {
    if (!signedIn) return { redirect: `/login?callbackUrl=${encodeURIComponent(pathname)}` };
    // Admins have no account area (permission matrix §1.2).
    if (isAdmin(role)) return { redirect: "/admin" };
  }
  return null;
}
