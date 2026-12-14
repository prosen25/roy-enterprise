import { expect, test } from "@playwright/test";
import { addToCart, CHARGER, register } from "./p2-helpers";

// The exact ₹4,800 / ₹5,000 boundary is covered in tests/unit/p2-pricing.test.ts.
test.describe("p2-fees", () => {
  test.beforeEach(async ({}, info) => {
    test.skip(info.project.name === "mobile", "desktop flows");
  });

  test("shipping below ₹5,000, free above; tiers, coupons and PIN restrictions", async ({
    page,
  }) => {
    await addToCart(page, CHARGER.path);
    await page.goto("/cart");
    const summary = page.getByTestId("order-summary");
    await expect(summary.getByTestId("summary-shipping")).toContainText("149");
    await expect(summary.getByTestId("summary-total")).toContainText("2,948");

    await page.getByRole("button", { name: "Increase quantity" }).click();
    await expect(summary.getByTestId("summary-shipping")).toContainText("Free");
    await expect(summary.getByTestId("summary-total")).toContainText("5,598");

    // 12 chargers: the 5% tier price.
    const qty = page.getByRole("textbox", { name: `Quantity of ${CHARGER.name}` });
    await qty.fill("12");
    await qty.press("Enter");
    await expect(page.getByTestId("cart-line")).toContainText("5% off");
    await expect(summary.getByTestId("summary-tier")).toContainText("1,680");

    await page.getByLabel("Coupon code").fill("EXPIRED50");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("This coupon has expired.")).toBeVisible();
    await page.getByLabel("Coupon code").fill("GREEN10");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(summary.getByTestId("summary-coupon")).toContainText("1,000");

    // A lithium pack cannot go to 744101.
    await addToCart(page, "/product/e-scooter-battery-48-v-51-2-v-30-ah-lfp");
    await page.goto("/cart");
    await page.getByLabel("Delivery PIN code").fill("744101");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(page.getByTestId("cart-pin-result")).toContainText("lithium battery restrictions");

    await page.getByRole("button", { name: /^Remove E-scooter/ }).click();
    await expect(page.getByTestId("cart-line")).toHaveCount(1);
  });

  test("quick add from a listing updates the header count", async ({ page }) => {
    await page.goto("/shop/chargers");
    await page.getByRole("button", { name: `Add ${CHARGER.name} to cart` }).click();
    await expect(page.getByTestId("mini-cart")).toBeVisible();
    await page.getByRole("button", { name: "Continue shopping" }).click();
    await expect(page.getByTestId("cart-count")).toHaveText("1");
  });
});

test.describe("p2-fees (mobile)", () => {
  test.beforeEach(async ({}, info) => {
    test.skip(info.project.name !== "mobile", "mobile only");
  });

  test("signed-in header, cart and checkout fit a phone screen", async ({ page }) => {
    await register(page);
    await page.goto(CHARGER.path);
    // The sticky bottom bar is the phone's add-to-cart button.
    await page.getByRole("button", { name: "Add to cart", exact: true }).last().click();
    await expect(page.getByTestId("mini-cart")).toBeVisible();
    for (const path of ["/cart", "/checkout", "/account", "/account/orders", CHARGER.path]) {
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
});
