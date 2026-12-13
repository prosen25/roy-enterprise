import { expect, test } from "@playwright/test";

test.describe("p1-search", () => {
  test.beforeEach(async ({}, info) => {
    test.skip(info.project.name === "mobile", "desktop flows");
  });

  test("header autocomplete suggests products and categories, then opens one", async ({ page }) => {
    await page.goto("/");
    const box = page.getByRole("combobox", { name: "Search products" });
    await box.fill("c");
    await page.waitForTimeout(400);
    await expect(page.getByTestId("search-suggestions")).toHaveCount(0); // fewer than 2 characters
    await box.fill("charg");
    const list = page.getByTestId("search-suggestions");
    await expect(list).toBeVisible();
    await expect(list.getByRole("option", { name: /Charger 54\.6 V 5 A/ })).toBeVisible();
    await expect(list.getByRole("option", { name: /^Chargers/ })).toBeVisible();
    expect(await list.getByRole("option").count()).toBeLessThanOrEqual(6 + 3);

    await list.getByRole("option", { name: /Charger 54\.6 V 5 A/ }).click();
    await expect(page).toHaveURL(/\/product\/charger-54-6-v-5-a-13s-nmc/);
  });

  test("Enter in the header search opens the results page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("combobox", { name: "Search products" }).fill("smart bms");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/search\?q=smart\+bms/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("smart bms");
  });

  test("AC: `48v 30ah lfp` returns only matching products, shown as selected chips", async ({
    page,
  }) => {
    await page.goto("/search?q=48v+30ah+lfp");
    const chips = page.getByTestId("filter-chips");
    await expect(chips).toContainText("48 V");
    await expect(chips).toContainText("≥ 30 Ah");
    await expect(chips).toContainText("LFP");

    const cards = page.getByTestId("product-card");
    const n = await cards.count();
    expect(n).toBeGreaterThan(3);
    for (let i = 0; i < n; i++) {
      const text = await cards.nth(i).innerText();
      expect(text, `card ${i}`).toContain("LFP");
      const volts = Number(/(\d+(?:\.\d+)?) V/.exec(text)?.[1]);
      expect(volts).toBeGreaterThanOrEqual(48);
      expect(volts).toBeLessThanOrEqual(51.2);
      expect(Number(/(\d+(?:\.\d+)?) Ah/.exec(text)?.[1])).toBeGreaterThanOrEqual(30);
    }

    // Removing a chip edits the query; the facets stay shared with the URL.
    await page.getByRole("link", { name: "Remove filter 48 V" }).click();
    await expect(page).toHaveURL(/q=30ah\+lfp(&|$)/);
    await expect(chips).not.toContainText("48 V");
    expect(await cards.count()).toBeGreaterThan(n);

    // Facet filters combine with the parsed ones and survive a reload.
    await page.getByRole("checkbox", { name: /^In stock only/ }).check();
    await expect(page).toHaveURL(/inStock=1/);
    await page.reload();
    await expect(page.getByRole("checkbox", { name: /^In stock only/ })).toBeChecked();
  });

  test("typos still match: 'lithum' finds lithium products", async ({ page }) => {
    await page.goto("/search?q=lithum");
    await expect(page.getByTestId("product-card").first()).toBeVisible();
  });

  test("synonym: 'ebike' maps to the e-cycle and e-scooter applications", async ({ page }) => {
    await page.goto("/search?q=ebike");
    await expect(page.getByTestId("filter-chips")).toContainText("E-cycle / E-scooter");
    await expect(page.getByTestId("product-card").first()).toBeVisible();
  });

  test("zero results shows suggestions and keeps the query", async ({ page }) => {
    await page.goto("/search?q=xqzjwv");
    await expect(page.getByRole("heading", { name: "No results for “xqzjwv”" })).toBeVisible();
    await expect(page.getByTestId("result-count")).toContainText("0 products");
    const popular = page.getByRole("list", { name: "Popular categories" });
    await expect(popular.getByRole("link", { name: "EV battery packs" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ask our team" })).toBeVisible();
    await popular.getByRole("link", { name: "Chargers" }).click();
    await expect(page).toHaveURL(/\/shop\/chargers/);
  });

  test("sorting by price changes the order and is kept in the URL", async ({ page }) => {
    await page.goto("/shop/chargers");
    await page.getByLabel("Sort by").selectOption("price-asc");
    await expect(page).toHaveURL(/sort=price-asc/);
    const first = page.getByTestId("product-card").first();
    await expect(first).toContainText("1,199");
    await page.getByLabel("Sort by").selectOption("price-desc");
    await expect(page.getByTestId("product-card").first()).toContainText("6,999");
  });

  test("load more shows the next page of results", async ({ page }) => {
    await page.goto("/shop");
    await expect(page.getByTestId("product-card")).toHaveCount(24);
    await page.getByRole("link", { name: "Load more" }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByTestId("product-card")).toHaveCount(48);
  });
});
