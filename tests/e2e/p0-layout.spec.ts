import { expect, test } from "@playwright/test";

test.describe("p0-layout", () => {
  test("header, footer and prototype banner are present", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Roy Enterprise home" }),
    ).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
    await expect(page.getByRole("note")).toContainText(
      "Prototype — demo data, no real payments or deliveries",
    );
  });

  test("navigation works (desktop menu or mobile hamburger)", async ({ page, isMobile }) => {
    await page.goto("/");
    if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
    const nav = page.getByRole("navigation", { name: isMobile ? "Mobile" : "Primary" });
    await nav.getByRole("link", { name: "About" }).click();
    await expect(page).toHaveURL(/\/about$/);
  });

  test("no horizontal scroll", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  });

  test("cart link is available (FEATURE_CART on since P2)", async ({ page }) => {
    await page.goto("/");
    // exact: product names such as "Golf Cart Battery" must not match the cart link.
    await expect(page.getByRole("link", { name: "Cart", exact: true })).toBeVisible();
  });

  test("site is marked noindex", async ({ page, request }) => {
    const res = await request.get("/");
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
    await page.goto("/");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });
});
