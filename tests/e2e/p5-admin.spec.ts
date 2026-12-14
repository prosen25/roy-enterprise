import "dotenv/config";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { addToCart, adminPage, register } from "./p2-helpers";

const run = `E2E${Date.now()}`;
const NAME = `${run} Test Charger`;
const prisma = new PrismaClient();

test.afterAll(async () => {
  // Leave the demo data as it was.
  await prisma.product.deleteMany({ where: { sku: run } });
  await prisma.coupon.deleteMany({ where: { code: run, redemptions: { none: {} } } });
  await prisma.$disconnect();
});

async function createProduct(admin: Page) {
  await admin.goto("/admin/products");
  await admin.getByRole("link", { name: "New product" }).click();
  const form = admin.getByRole("form", { name: "Product" });
  await form.getByLabel("Name", { exact: true }).fill(NAME);
  await form.getByLabel("SKU").fill(run);
  await form.getByLabel("Category").selectOption({ label: "Chargers" });
  // Only the attributes that fit a charger are offered.
  await expect(form.getByLabel("Charger output (V)")).toBeVisible();
  await expect(form.getByLabel("Cycle life")).toHaveCount(0);
  await form.getByLabel("Short description").fill("A charger made by the end-to-end test.");
  await form.getByLabel("Description (Markdown)").fill("Test product.");
  await form.getByLabel("Price incl. GST (₹)").fill("2500");
  await form.getByLabel("MRP (₹)").fill("2000");
  await form.getByLabel("Chemistry").selectOption("LFP");
  await form.getByLabel("Charger output (V)").fill("58.4");
  await form.getByRole("checkbox", { name: "charger-1", exact: true }).check();

  // A rejected save keeps what was typed.
  await form.getByRole("button", { name: "Create product" }).click();
  await expect(form).toContainText("MRP cannot be below the price");
  await expect(form.getByLabel("Name", { exact: true })).toHaveValue(NAME);
  await form.getByLabel("MRP (₹)").fill("3000");
  await form.getByRole("button", { name: "Create product" }).click();
  await expect(admin).toHaveURL(/\/admin\/products\/(?!new)\w+$/, { timeout: 20_000 });
}

test("p5-admin: product → storefront, restock notification, coupon, audit log", async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);
  const { page: admin, context } = await adminPage(browser);
  await createProduct(admin);
  const productUrl = admin.url();

  // It is in the storefront, and counted in the facets.
  await page.goto("/shop/chargers");
  await expect(page.getByRole("link", { name: NAME, exact: true })).toBeVisible();
  await page.goto("/shop/chargers?chemistry=LFP");
  await expect(page.getByRole("link", { name: NAME, exact: true })).toBeVisible();

  // It is out of stock: a customer asks to be told.
  await register(page);
  const path = `/product/${run.toLowerCase()}-test-charger`;
  await page.goto(path);
  await page.getByRole("button", { name: /Notify me/ }).click();
  await expect(page.getByRole("status").filter({ hasText: "notify you" })).toBeVisible();

  await admin.goto(`/admin/inventory?q=${run}`);
  await admin.getByLabel(`Stock of ${NAME}`).fill("20");
  await admin.getByRole("button", { name: `Save ${NAME}` }).click();
  await expect(admin.getByRole("main")).toContainText("1 waiting customer told");

  await page.goto("/account/notifications");
  await expect(page.getByRole("main")).toContainText(`${NAME} is back in stock`);

  // A new coupon works for that customer.
  await admin.goto("/admin/coupons");
  await admin.getByText("Create a coupon").click();
  const coupon = admin.getByRole("form", { name: "New coupon" });
  await coupon.getByLabel("Code").fill(run);
  await coupon.getByLabel("Value (% or ₹)").fill("10");
  await coupon.getByLabel("Valid to").fill("2030-12-31");
  await coupon.getByRole("button", { name: "Create coupon" }).click();
  await expect(coupon).toContainText(`Coupon ${run} saved.`);

  await addToCart(page, path);
  await page.goto("/cart");
  await page.getByLabel("Coupon code").fill(run);
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByTestId("summary-coupon")).toContainText("₹250");

  // A price edit shows in the audit log.
  await admin.goto(productUrl);
  await admin.getByLabel("Price incl. GST (₹)").fill("2400");
  await admin.getByRole("button", { name: "Save product" }).click();
  await expect(admin.getByText("Product saved.")).toBeVisible({ timeout: 20_000 });
  await admin.goto("/admin/audit-log?entity=Product");
  const entry = admin.getByTestId("audit-entry").first();
  await entry.locator("summary").click();
  await expect(entry).toContainText("2500 → 2400");

  // Deactivated, it disappears from the shop.
  await admin.goto(`/admin/products?q=${run}`);
  await admin.getByRole("checkbox", { name: `Select ${NAME}` }).check();
  await admin.getByRole("button", { name: "Deactivate selected" }).click();
  await expect(admin.getByRole("main")).toContainText("1 product deactivated.");
  await page.goto("/shop/chargers");
  await expect(page.getByRole("link", { name: NAME, exact: true })).toHaveCount(0);
  expect((await page.goto(path))?.status()).toBe(404);
  await context.close();
});

test("p5-admin: a shipping fee change reaches the cart, and a hidden review goes", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const { page: admin, context } = await adminPage(browser);
  await register(page);
  await addToCart(page, "/product/charger-54-6-v-5-a-13s-nmc");

  const setFee = async (fee: string) => {
    await admin.goto("/admin/settings");
    await admin.getByLabel("Shipping fee (₹)").fill(fee);
    await admin.getByRole("button", { name: "Save settings" }).click();
    await expect(admin.getByText("Settings saved.")).toBeVisible({ timeout: 20_000 });
  };
  try {
    await setFee("175");
    await page.goto("/cart");
    await expect(page.getByTestId("summary-shipping")).toContainText("₹175");
  } finally {
    await setFee("149");
  }

  await admin.goto("/admin/reviews");
  const review = admin.getByTestId("admin-review").first();
  const title = (await review.locator("p").first().innerText()).replace(/^\d\/5 · /, "").trim();
  await review.getByRole("button", { name: "Hide review" }).click();
  await expect(review.getByRole("button", { name: "Show review" })).toBeVisible({
    timeout: 20_000,
  });
  await admin.goto(`/admin/reviews?show=hidden`);
  const hidden = admin.getByTestId("admin-review").filter({ hasText: title }).first();
  await hidden.getByRole("button", { name: "Show review" }).click();
  await expect(admin.getByTestId("admin-review").filter({ hasText: title })).toHaveCount(0);
  await context.close();
});

test("p5-admin: dashboard, search, export and every page at 1024 px", async ({ browser }) => {
  test.setTimeout(90_000);
  const { page: admin, context } = await adminPage(browser);
  await admin.setViewportSize({ width: 1024, height: 700 });

  await expect(admin.getByTestId("kpi-Revenue, 30 days")).toContainText("₹");
  await expect(admin.getByTestId("revenue-chart").locator("li")).toHaveCount(30);

  await admin.getByRole("searchbox", { name: /Search orders/ }).fill("ravi@demo");
  await admin.keyboard.press("Enter");
  await expect(admin.getByRole("region", { name: "Customers" })).toContainText("ravi@demo.roy");
  await expect(admin.getByRole("region", { name: "Orders" }).getByRole("link")).not.toHaveCount(0);

  const csv = await admin.request.get("/admin/inventory/export?low=1");
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(await csv.text()).toContain("SKU,Name,Category,Stock");

  const nav = admin.getByRole("navigation", { name: "Admin" });
  const links = await nav
    .getByRole("link")
    .evaluateAll((a) => a.map((x) => x.getAttribute("href")!));
  expect(links.length).toBeGreaterThanOrEqual(13);
  for (const href of [...links, "/admin/products/new"]) {
    const response = await admin.goto(href);
    expect(response?.status(), href).toBe(200);
    await expect(admin.getByRole("heading", { level: 1 }), href).toBeVisible();
    const overflow = await admin.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `${href} scrolls sideways`).toBeLessThanOrEqual(0);
  }
  await context.close();
});

test("p5-admin: customers cannot use the console or its export", async ({ page }) => {
  await register(page);
  await page.goto("/admin/products");
  await expect(page).toHaveURL(/\/account\?denied=admin/);
  const csv = await page.request.get("/admin/inventory/export", { maxRedirects: 0 });
  expect(csv.status()).not.toBe(200);
});
