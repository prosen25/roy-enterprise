import { expect, test } from "@playwright/test";
import { addToCart, CHARGER, placeOrder, register } from "./p2-helpers";

test("p2-payment-fail: card failure → retry page → UPI success, same order", async ({ page }) => {
  test.setTimeout(90_000);
  await register(page);
  await addToCart(page, CHARGER.path);
  await page.goto("/checkout");
  await placeOrder(page, /^Credit \/ debit card/);

  await expect(page.getByRole("button", { name: "Simulate failure" })).toBeVisible({
    timeout: 20_000,
  });
  const orderNo = (await page.getByText(/^Order RE-/).innerText()).replace("Order ", "");
  await page.getByRole("button", { name: "Simulate failure" }).click();

  await expect(page.getByRole("heading", { name: "Retry payment" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole("alert").filter({ hasText: "declined" })).toBeVisible();
  await page.getByLabel("Change payment method").selectOption("UPI");
  await expect(page.getByLabel("UPI ID")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Simulate success" }).click();

  await expect(page).toHaveURL(new RegExp(`/order/${orderNo}/confirmation`), { timeout: 20_000 });
  await page.goto("/account/notifications");
  const list = page.getByTestId("notification-list");
  await expect(list).toContainText(`Payment failed for ${orderNo}`);
  await expect(list).toContainText(`Order ${orderNo} confirmed`);

  // The customer can still cancel before packing; a refund is recorded.
  await page.goto(`/account/orders/${orderNo}`);
  await page.getByRole("button", { name: "Cancel order" }).click();
  await page.getByLabel("Reason for cancelling").fill("Ordered by mistake");
  await page.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(page.getByTestId("timeline")).toContainText("Cancelled", { timeout: 20_000 });
  await expect(page.getByText(/^Refund/)).toBeVisible();
});
