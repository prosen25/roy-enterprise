import { describe, expect, it } from "vitest";
import { guardPath, isAdmin } from "@/lib/roles";
import { safeCallbackUrl } from "@/lib/safe-redirect";

describe("role guard", () => {
  it("isAdmin only for ADMIN", () => {
    expect(isAdmin("ADMIN")).toBe(true);
    expect(isAdmin("CUSTOMER")).toBe(false);
    expect(isAdmin(undefined)).toBe(false);
  });
  it("guests are sent to login for /account and /admin, keeping the target", () => {
    expect(guardPath("/account/orders", undefined)).toEqual({
      redirect: "/login?callbackUrl=%2Faccount%2Forders",
    });
    expect(guardPath("/admin", null)?.redirect).toMatch(/^\/login/);
  });
  it("customers are blocked from /admin but can use /account", () => {
    expect(guardPath("/admin", "CUSTOMER")).toEqual({ redirect: "/account?denied=admin" });
    expect(guardPath("/admin/products", "CUSTOMER")).not.toBeNull();
    expect(guardPath("/account", "CUSTOMER")).toBeNull();
  });
  it("admins can use /admin and are redirected from /account", () => {
    expect(guardPath("/admin/orders", "ADMIN")).toBeNull();
    expect(guardPath("/account", "ADMIN")).toEqual({ redirect: "/admin" });
  });
  it("public pages are never guarded, and look-alike prefixes are not matched", () => {
    expect(guardPath("/", undefined)).toBeNull();
    expect(guardPath("/administrator", undefined)).toBeNull();
    expect(guardPath("/accounting", undefined)).toBeNull();
  });
});

describe("safeCallbackUrl", () => {
  it("allows relative paths only", () => {
    expect(safeCallbackUrl("/account/orders", "/x")).toBe("/account/orders");
    expect(safeCallbackUrl("https://evil.com", "/x")).toBe("/x");
    expect(safeCallbackUrl("//evil.com", "/x")).toBe("/x");
    expect(safeCallbackUrl("/\\evil.com", "/x")).toBe("/x");
    expect(safeCallbackUrl(null, "/x")).toBe("/x");
    expect(safeCallbackUrl("", "/x")).toBe("/x");
  });
});
