import { expect, test } from "@playwright/test";
import { adminPage, fillRegistration, placeOrder } from "./p2-helpers";

const PACK = "E-scooter Battery 48 V (51.2 V) 30 Ah LFP";

test("p2-checkout: search → cart → sign up → UPI → delivery → invoice → review → reorder", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);

  // Guest: search, open a product, add to cart.
  await page.goto("/search?q=48v+lfp");
  await page.getByRole("link", { name: PACK, exact: true }).click();
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  const drawer = page.getByTestId("mini-cart");
  await expect(drawer).toContainText(PACK);
  await drawer.getByRole("link", { name: "Checkout" }).click();

  // Sign up inside checkout; the guest cart follows the new account.
  await expect(page.getByRole("heading", { name: "Create an account to check out" })).toBeVisible();
  const email = await fillRegistration(page);
  await expect(page.getByRole("heading", { level: 1, name: "Checkout" })).toBeVisible({
    timeout: 20_000,
  });
  await placeOrder(page, /^UPI/);

  // Mock payment.
  await expect(page).toHaveURL(/\/checkout\/payment\//, { timeout: 20_000 });
  await expect(page.getByText("Prototype — no real payment is processed")).toBeVisible();
  await page.getByRole("button", { name: "Simulate success" }).click();
  await expect(page).toHaveURL(/\/order\/RE-\d{4}-\d{6}\/confirmation/, { timeout: 20_000 });
  const orderNo = await page.getByTestId("order-no").innerText();

  // Admin moves it to Delivered.
  const admin = await adminPage(browser);
  await admin.page.goto(`/admin/orders/${orderNo}`);
  await admin.page.getByRole("button", { name: "Simulate full delivery" }).click();
  await expect(admin.page.getByText("No further actions for this order.")).toBeVisible({
    timeout: 20_000,
  });
  await admin.context.close();

  // Customer: timeline, shipment and notifications.
  await page.goto(`/account/orders/${orderNo}`);
  const timeline = page.getByTestId("timeline");
  await expect(timeline).toContainText("Delivered");
  await expect(timeline).not.toContainText("to come");
  await expect(page.getByTestId("shipment")).toContainText("RoyExpress (simulated) · AWB RE");

  await page.getByRole("button", { name: /^Notifications, \d+ unread/ }).click();
  await expect(page.getByTestId("notification-menu")).toContainText(
    `Order ${orderNo} has been delivered`,
  );
  await page.getByRole("button", { name: "Mark all read" }).click();
  await expect(page.getByRole("button", { name: "Notifications", exact: true })).toBeVisible();

  // Invoice PDF downloads.
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download invoice" }).click();
  expect((await download).suggestedFilename()).toBe(`invoice-${orderNo}.pdf`);
  const pdf = await page.request.get(`/order/${orderNo}/invoice`);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).toString("latin1")).toContain("NOT A TAX INVOICE");

  // Public tracking by order number + email.
  await page.goto("/support/track");
  await page.getByLabel(/^Order number/).fill(orderNo);
  await page.getByLabel(/^Email/).fill(email);
  await page.getByRole("button", { name: "Track" }).click();
  await expect(page.getByTestId("track-result")).toContainText("Delivered");

  // Verified-buyer review.
  await page.goto("/product/e-scooter-battery-48-v-51-2-v-30-ah-lfp");
  await page.getByRole("tab", { name: /Reviews/ }).click();
  const form = page.getByRole("form", { name: "Write a review" });
  await form.getByLabel("Rating").selectOption("5");
  await form.getByLabel("Review title").fill("Great range");
  await form.getByLabel("Your review").fill("Comfortably covers my daily commute.");
  await form.getByRole("button", { name: "Submit review" }).click();
  await page.getByRole("tab", { name: /Reviews/ }).click();
  await expect(page.getByTestId("reviews")).toContainText("Great range");
  await expect(page.getByRole("form", { name: "Write a review" })).toHaveCount(0);

  // Reorder.
  await page.goto(`/account/orders/${orderNo}`);
  await page.getByRole("button", { name: "Reorder" }).click();
  await expect(page).toHaveURL(/\/cart$/, { timeout: 20_000 });
  await expect(page.getByTestId("cart-line")).toContainText(PACK);
});

test("p2: another customer cannot open someone's order", async ({ page, browser }) => {
  await page.goto("/login");
  await page.getByTestId("demo-priya@demo.roy").click();
  await expect(page).toHaveURL(/\/account$/, { timeout: 20_000 });
  await page.goto("/account/orders");
  const own = await page.getByTestId("order-list").getByRole("link").first().innerText();

  // A separate context: clearing cookies races with Priya's in-flight session refresh.
  const context = await browser.newContext();
  const ravi = await context.newPage();
  await ravi.goto("/login");
  await ravi.getByTestId("demo-ravi@demo.roy").click();
  await expect(ravi).toHaveURL(/\/account$/, { timeout: 20_000 });
  expect((await ravi.goto(`/account/orders/${own}`))?.status()).toBe(404);
  expect((await ravi.request.get(`/order/${own}/invoice`)).status()).toBe(404);
  await context.close();
});
