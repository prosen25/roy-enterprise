import { expect, test } from "@playwright/test";

test.describe("p0-pages", () => {
  for (const [path, heading] of [
    ["/about", "About Roy Enterprise"],
    ["/certifications", "Certifications"],
    ["/legal/terms", "Terms and conditions"],
    ["/legal/battery-safety", "Battery safety"],
  ] as const) {
    test(`${path} renders`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    });
  }

  test("unknown legal page is a 404", async ({ page }) => {
    const res = await page.goto("/legal/nope");
    expect(res?.status()).toBe(404);
  });

  test("contact form saves an enquiry (success + validation)", async ({ page }) => {
    await page.goto("/contact");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Enter your name.")).toBeVisible();
    await page.getByLabel("Name").fill("Test Person");
    await page.getByLabel("Email").fill("person@test.roy");
    await page.getByLabel(/^Message/).fill("Hello, I need a 48V battery quote.");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByRole("status")).toContainText("received your message");
  });
});
