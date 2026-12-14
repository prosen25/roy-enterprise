import { expect, test, type Page } from "@playwright/test";

const SCOOTER_30 = "E-scooter Battery 48 V (51.2 V) 30 Ah LFP";

async function login(page: Page, returnTo: string) {
  await page.goto(`/login?callbackUrl=${encodeURIComponent(returnTo)}`);
  await page.getByLabel("Email").fill("ravi@demo.roy");
  await page.getByLabel("Password").fill("Demo@1234");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(returnTo.replace(/[/?]/g, "\\$&")), { timeout: 20_000 });
}

test.describe("p1-browse", () => {
  test.beforeEach(async ({}, info) => {
    test.skip(info.project.name === "mobile", "desktop flows");
  });

  test("mega-menu → category → 3 filters → reload keeps them → product → variant → PIN codes", async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .getByRole("navigation", { name: "Primary" })
      .getByRole("button", { name: "Shop" })
      .click();
    await page
      .locator("#mega-menu")
      .getByRole("link", { name: "EV battery packs", exact: true })
      .click();
    await expect(page).toHaveURL(/\/shop\/ev-battery-packs$/);
    await expect(page.getByRole("heading", { level: 1, name: "EV battery packs" })).toBeVisible();

    const count = page.getByTestId("result-count");
    await expect(count).toContainText("12 products");

    await page.getByRole("checkbox", { name: /^LFP/ }).check();
    await expect(page).toHaveURL(/chemistry=LFP/);
    await page.getByRole("checkbox", { name: /^51\.2 V/ }).check();
    await expect(page).toHaveURL(/voltage=51\.2/);
    await page.getByRole("checkbox", { name: /^In stock only/ }).check();
    await expect(page).toHaveURL(/inStock=1/);

    const filteredCount = await count.innerText();
    await expect(page.getByTestId("filter-chips").getByRole("link")).toHaveCount(3);

    // AC: reloading restores the same results and the same controls.
    await page.reload();
    await expect(count).toHaveText(filteredCount);
    await expect(page.getByRole("checkbox", { name: /^LFP/ })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: /^51\.2 V/ })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: /^In stock only/ })).toBeChecked();

    await page.getByRole("link", { name: SCOOTER_30, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: SCOOTER_30 })).toBeVisible();
    await expect(page.getByTestId("price").first()).toContainText("27,999");
    await expect(page.getByText("Inclusive of GST")).toBeVisible();
    await expect(page.getByRole("table", { name: "Quantity discounts" })).toContainText("5% off");

    // Variant switch
    await page.getByTestId("variant-selector").getByRole("link", { name: "40 Ah · XT90" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("40 Ah");
    await expect(page.getByTestId("price").first()).toContainText("35,999");

    // PIN code checks
    const pin = page.getByPlaceholder("Enter 6-digit PIN code");
    const result = page.getByTestId("pin-result");
    await pin.fill("799001");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(result).toContainText("Sorry, we don't deliver here yet.");
    await pin.fill("400001");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(result).toContainText("Delivers to Mumbai");
    await pin.fill("744101");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(result).toContainText("lithium battery restrictions");
    await pin.fill("12");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(result).toContainText("valid 6-digit");
  });

  test("product page tabs, downloads and review sorting", async ({ page, request }) => {
    await page.goto("/product/e-scooter-battery-48-v-51-2-v-30-ah-lfp");
    await expect(page.getByRole("tab", { name: "Overview" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.getByRole("tab", { name: "Specifications" }).click();
    await expect(page.getByRole("tabpanel", { name: "Specifications" })).toContainText(
      "Nominal voltage",
    );
    await page.getByRole("tab", { name: "Downloads" }).click();
    const doc = page.getByRole("link", { name: /Datasheet/ });
    await expect(doc).toBeVisible();
    const res = await request.get((await doc.getAttribute("href"))!);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("application/pdf");
    expect((await res.body()).subarray(0, 5).toString()).toBe("%PDF-");

    await page.getByRole("tab", { name: /Reviews/ }).click();
    await page.getByRole("link", { name: "Highest" }).click();
    await expect(page).toHaveURL(/rsort=highest/);
    await expect(page.getByTestId("reviews")).toBeVisible();
    await expect(
      page.getByText("Safety notice").or(page.getByLabel("Safety notice")),
    ).toBeVisible();
  });

  test("compare tray → compare table highlights differences", async ({ page }) => {
    await page.goto("/shop/ev-battery-packs?chemistry=LFP&voltage=51.2");
    for (const name of [
      SCOOTER_30,
      "E-scooter Battery 48 V (51.2 V) 40 Ah LFP",
      "E-scooter Battery 48 V (51.2 V) 30 Ah LFP, Anderson",
    ]) {
      await page.getByLabel(`Compare ${name}`, { exact: true }).check();
    }
    const tray = page.getByTestId("compare-tray");
    await expect(tray).toContainText("(3/4)");
    await tray.getByRole("link", { name: "Compare now" }).click();
    await expect(page).toHaveURL(/\/compare\?p=/);

    const table = page.getByTestId("compare-table");
    await expect(table.getByRole("link", { name: /^E-scooter Battery.* Ah LFP/ })).toHaveCount(3);
    await expect(table.getByRole("row", { name: /^Capacity/ })).toHaveAttribute(
      "data-differs",
      "true",
    );
    await expect(table.getByRole("row", { name: /^Connector/ })).toHaveAttribute(
      "data-differs",
      "true",
    );
    await expect(table.getByRole("row", { name: /^Chemistry/ })).toHaveAttribute(
      "data-differs",
      "false",
    );
    await expect(table.getByRole("row", { name: /^Motor power/ })).toHaveCount(0); // empty rows are hidden

    await page
      .getByRole("link", { name: /^Remove E-scooter Battery 48 V \(51.2 V\) 40 Ah LFP/ })
      .click();
    await expect(table.getByRole("link", { name: /^E-scooter Battery.* Ah LFP/ })).toHaveCount(2);
  });

  test("compare tray holds at most four products", async ({ page }) => {
    await page.goto("/shop/chargers");
    const boxes = page.getByRole("checkbox", { name: /^Compare / });
    for (let i = 0; i < 4; i++) await boxes.nth(i).check();
    await boxes.nth(4).click(); // refused with a toast: the tray is full
    await expect(boxes.nth(4)).not.toBeChecked();
    await expect(page.getByTestId("compare-tray")).toContainText("(4/4)");
    await page.getByRole("button", { name: "Clear" }).click();
    await expect(page.getByTestId("compare-tray")).toHaveCount(0);
  });

  test("wishlist (signed in) and notify me on an out-of-stock product", async ({ page }) => {
    // Guests are sent to sign in.
    await page.goto("/product/ev-battery-72-v-76-8-v-40-ah-lfp");
    await page.getByRole("button", { name: /Add .* to wishlist/ }).click();
    await expect(page).toHaveURL(/\/login\?callbackUrl=/);

    await login(page, "/product/ev-battery-72-v-76-8-v-40-ah-lfp");
    await expect(page.getByTestId("stock-status")).toHaveText(/Out of stock/);
    // Out of stock → Notify me (once per user and product; AC).
    const notify = page.getByRole("button", { name: "Notify me" });
    if (await notify.isVisible()) await notify.click();
    await expect(page.getByRole("status").filter({ hasText: "notify you" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("status").filter({ hasText: "notify you" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Notify me" })).toHaveCount(0);

    // Wishlist add → appears in /account/wishlist → remove.
    const heart = page.getByRole("button", { name: /to wishlist|from wishlist/ }).first();
    if ((await heart.getAttribute("aria-pressed")) === "true") await heart.click();
    // The heart is disabled while saving; navigating before it re-enables cancels the save.
    await expect(heart).toBeEnabled();
    await page
      .getByRole("button", { name: /^Add .* to wishlist/ })
      .first()
      .click();
    await expect(
      page.getByRole("button", { name: /^Remove .* from wishlist/ }).first(),
    ).toBeVisible();
    await expect(heart).toBeEnabled();
    await page.goto("/account/wishlist");
    const wl = page.getByTestId("wishlist");
    await expect(
      wl.getByRole("link", { name: "EV Battery 72 V (76.8 V) 40 Ah LFP" }),
    ).toBeVisible();
    await wl.getByRole("button", { name: /^Remove .* from wishlist/ }).click();
    await expect(page.getByText("Removed from wishlist")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Your wishlist is empty")).toBeVisible();
  });

  test("recently viewed shows earlier products", async ({ page }) => {
    await page.goto("/product/charger-54-6-v-5-a-13s-nmc");
    // The view is recorded after hydration; wait for it before leaving the page.
    await page.waitForFunction(() =>
      window.localStorage.getItem("roy.recent")?.includes("charger-54-6-v"),
    );
    await page.goto("/product/charger-58-4-v-10-a-16s-lfp");
    const recent = page.getByTestId("recently-viewed");
    await expect(recent.getByRole("link", { name: "Charger 54.6 V 5 A (13S NMC)" })).toBeVisible();
    await expect(recent.getByRole("link", { name: "Charger 58.4 V 10 A (16S LFP)" })).toHaveCount(
      0,
    ); // not itself
    await page.goto("/");
    await expect(page.getByTestId("recently-viewed")).toContainText(
      "Charger 58.4 V 10 A (16S LFP)",
    );
  });

  test("price-on-request product offers a quote, not a price", async ({ page }) => {
    await page.goto("/product/commercial-ess-cabinet-30-kwh");
    await expect(page.getByText("Price on request").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Contact us for a quote" })).toBeVisible();
    await expect(page.getByTestId("price")).toHaveCount(0);
  });

  test("applications route and unknown routes", async ({ page }) => {
    await page.goto("/applications/solar");
    await expect(
      page.getByRole("heading", { level: 1, name: "Batteries for Solar" }),
    ).toBeVisible();
    expect((await page.goto("/applications/nope"))?.status()).toBe(404);
    expect((await page.goto("/shop/nope"))?.status()).toBe(404);
    expect((await page.goto("/product/nope"))?.status()).toBe(404);
  });

  test("no horizontal scroll on listing and product pages", async ({ page }) => {
    for (const path of ["/shop", "/product/golf-cart-battery-51-2-v-150-ah-lfp", "/compare"]) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, path).toBe(false);
    }
  });

  test("sitemap and robots", async ({ request }) => {
    const sm = await request.get("/sitemap.xml");
    expect(sm.status()).toBe(200);
    const xml = await sm.text();
    expect(xml).toContain("/product/golf-cart-battery-51-2-v-150-ah-lfp");
    expect(xml).toContain("/shop/chargers");
    expect(xml).not.toContain("refurbished");
    expect((await request.get("/robots.txt")).status()).toBe(200);
  });
});

test.describe("p1-browse (mobile)", () => {
  test.beforeEach(async ({}, info) => {
    test.skip(info.project.name !== "mobile", "mobile only");
  });
  test("filters open from a button and cards stack in one column", async ({ page }) => {
    await page.goto("/shop");
    const toggle = page.getByRole("button", { name: /^Filters/ });
    await expect(toggle).toBeVisible();
    await expect(page.getByRole("checkbox", { name: /^LFP/ })).toBeHidden();
    await toggle.click();
    await expect(page.getByRole("checkbox", { name: /^LFP/ })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  });
});
