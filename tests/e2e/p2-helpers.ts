import { expect, type Browser, type Page } from "@playwright/test";

export const CHARGER = {
  name: "Charger 54.6 V 5 A (13S NMC)",
  path: "/product/charger-54-6-v-5-a-13s-nmc",
};

/** A new account per run keeps orders, coupons and reviews independent. */
export async function fillRegistration(page: Page) {
  const email = `p2-${Date.now()}-${Math.floor(Math.random() * 1e6)}@e2e.roy`;
  await page.getByLabel(/^Full name/).fill("Test Buyer");
  await page.getByLabel(/^Email/).fill(email);
  await page.getByLabel(/^Password/).fill("Buyer@1234");
  await page.getByRole("button", { name: "Create account" }).click();
  return email;
}

export async function register(page: Page) {
  await page.goto("/register");
  const email = await fillRegistration(page);
  await expect(page).toHaveURL(/\/account$/, { timeout: 20_000 });
  return email;
}

export async function addToCart(page: Page, path: string, qty = 1) {
  await page.goto(path);
  if (qty > 1) {
    const input = page.getByRole("textbox", { name: /^Quantity of/ });
    await input.fill(String(qty));
    await input.press("Enter");
  }
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await expect(page.getByTestId("mini-cart")).toBeVisible();
}

/** Checkout steps 1–4 for a first-time buyer, ending with "Place order". */
export async function placeOrder(page: Page, method: RegExp, pincode = "400001") {
  await page.getByLabel(/^Label/).fill("Home");
  await page.getByLabel(/^Recipient name/).fill("Test Buyer");
  await page.getByLabel(/^Mobile number/).fill("9876543210");
  await page.getByLabel(/^PIN code/).fill(pincode);
  await page.getByLabel(/^Address line 1/).fill("1 Test Road");
  await page.getByLabel(/^City/).fill("Mumbai");
  await page.getByLabel(/^State/).fill("Maharashtra");
  await page.getByRole("button", { name: "Save address" }).click();
  await page.getByRole("button", { name: "Deliver here" }).click();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.getByRole("radio", { name: method }).check();
  await page.getByRole("button", { name: "Review order" }).click();
  await page.getByRole("button", { name: "Place order" }).click();
}

export async function adminPage(browser: Browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByTestId("demo-admin@demo.roy").click();
  await expect(page).toHaveURL(/\/admin$/, { timeout: 20_000 });
  return { page, context };
}
