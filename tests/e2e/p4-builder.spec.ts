import { expect, test, type Page } from "@playwright/test";
import { adminPage, fillRegistration, placeOrder, register } from "./p2-helpers";

const price = (page: Page) => page.getByTestId("pack-price");
const status = (page: Page) => page.getByTestId("pack-status");
const amount = async (page: Page) => Number((await price(page).innerText()).replace(/[^\d]/g, ""));

/** The acceptance-criteria pack: 21700 13S6P, 40 A, standard BMS, ABS, XT90. */
async function buildPack(page: Page) {
  await page.goto("/pack-builder");
  await page.getByRole("radio", { name: /^21700 NMC 5000/ }).check();
  await page.getByLabel("Continuous current (A)").fill("40");
  await page.getByRole("radio", { name: "XT90" }).check();
}

test.describe("p4-builder", () => {
  test("build → save → share → duplicate → cart → checkout → order shows the configuration", async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000);
    await register(page);
    await buildPack(page);

    const sheet = page.getByTestId("spec-sheet");
    for (const value of ["13S6P · 78 cells", "46.8 V", "30 Ah", "1,404 Wh", "40 A", "6.3 kg"])
      await expect(sheet).toContainText(value);
    await expect(price(page)).toHaveText("₹41,680");
    await expect(status(page)).toContainText("Standard configuration");

    await page.getByRole("button", { name: "Share link" }).click();
    const link = page.getByLabel("Share link to this pack");
    await expect(link).toHaveValue(/\/pack-builder\/[0-9A-Z]{8}$/, { timeout: 20_000 });
    const url = await link.inputValue();

    await page.goto("/account/pack-configs");
    await expect(page.getByTestId("pack-config")).toContainText("46.8 V 30 Ah NMC (13S6P)");

    // Someone else opens the link: read-only, then a copy to edit and buy.
    const context = await browser.newContext();
    const friend = await context.newPage();
    await friend.goto(url);
    await expect(friend.getByRole("heading", { name: "Shared battery pack" })).toBeVisible();
    await expect(friend.getByRole("radio")).toHaveCount(0);
    await expect(price(friend)).toHaveText("₹41,680");
    await friend.getByRole("link", { name: "Duplicate & edit" }).click();
    await expect(friend.getByRole("radio", { name: "XT90" })).toBeChecked();
    await friend.getByRole("button", { name: "Add to cart" }).click();
    await expect(friend.getByTestId("mini-cart")).toContainText("Custom pack 46.8 V 30 Ah");

    await friend.goto("/cart");
    const line = friend.getByTestId("cart-line");
    await expect(line).toContainText("40 A Standard BMS · ABS enclosure · XT90");
    await expect(line).toContainText("Built to order · ships in 7 working days");
    await friend.getByRole("link", { name: "Proceed to checkout" }).click();
    await fillRegistration(friend);
    await expect(friend.getByRole("heading", { level: 1, name: "Checkout" })).toBeVisible({
      timeout: 20_000,
    });
    await placeOrder(friend, /^UPI/);
    await expect(friend).toHaveURL(/\/checkout\/payment\//, { timeout: 20_000 });
    await friend.getByRole("button", { name: "Simulate success" }).click();
    await expect(friend).toHaveURL(/\/confirmation$/, { timeout: 20_000 });
    await expect(friend.getByRole("main")).toContainText("21700 NMC 5000 mAh · 40 A");
    const orderNo = await friend.getByTestId("order-no").innerText();
    await friend.goto(`/account/orders/${orderNo}`);
    await expect(friend.getByRole("main")).toContainText("ABS enclosure · XT90");
    await expect(friend.getByRole("main")).toContainText("RE-PACK-13S6P");
    await context.close();
  });

  test("live summary: options change price and weight without moving the page", async ({
    page,
  }) => {
    await buildPack(page);
    const before = await amount(page);
    // Positions that ignore scrolling: inside the summary card, and within the page.
    const measure = () =>
      page.evaluate(() => {
        const find = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
        const card = find("pack-review").getBoundingClientRect();
        const inCard = ["pack-price", "pack-status", "spec-sheet"].map((id) => {
          const r = find(id).getBoundingClientRect();
          return [Math.round(r.top - card.top + find("pack-review").scrollTop), r.height];
        });
        const last = document.querySelector('input[name="connector"]:last-of-type')!;
        return {
          card: [card.width, find("pack-review").scrollHeight],
          inCard,
          lastChoice: Math.round(last.getBoundingClientRect().top + window.scrollY),
        };
      });
    const layout = await measure();

    // Time from the click to the new price appearing, measured in the page.
    const elapsed = await page.evaluate(async () => {
      const target = document.querySelector('[data-testid="pack-price"]')!;
      const smart = [...document.querySelectorAll("label")].find((l) =>
        l.textContent?.startsWith("Smart Bluetooth"),
      )!;
      const changed = new Promise<void>((done) =>
        new MutationObserver(() => done()).observe(target, {
          childList: true,
          characterData: true,
          subtree: true,
        }),
      );
      const start = performance.now();
      smart.click();
      await changed;
      return performance.now() - start;
    });
    expect(elapsed).toBeLessThan(100);
    expect(await amount(page)).toBeGreaterThan(before);

    await page.getByRole("radio", { name: /^18650 NMC 2600/ }).check();
    await expect(page.getByTestId("spec-sheet")).toContainText("15.6 Ah");
    await expect(page.getByTestId("spec-sheet")).toContainText("4.1 kg");

    // Errors and the custom badge use reserved space.
    await page.getByLabel("Continuous current (A)").fill("80");
    await expect(status(page)).toContainText("Add more parallel cells");
    await expect(page.getByRole("button", { name: "Add to cart" })).toBeDisabled();
    expect(await measure()).toEqual(layout);
    await page.getByLabel("Continuous current (A)").fill("30");
    await expect(status(page)).toContainText("Standard configuration");
    expect(await measure()).toEqual(layout);
    // The price stays in view while choosing further down the page.
    await page.getByRole("radio", { name: "M8 bolt terminals" }).check();
    await expect(price(page)).toBeInViewport();
  });

  test("a 96 V pack needs custom engineering and a quote", async ({ page }) => {
    await page.goto("/pack-builder");
    await page.getByRole("radio", { name: "Target voltage / capacity" }).check();
    await page.getByLabel("Target voltage (V)").fill("96");
    await page.getByLabel("Target capacity (Ah)").fill("30");
    // 96 V is beyond the 24S limit: the counts stop there and the real voltage is shown.
    await expect(page.getByRole("main")).toContainText("= 24S 6P (86.4 V, 30 Ah)");
    await expect(status(page)).toContainText("Custom engineering required");
    await expect(page.getByRole("button", { name: "Request quote" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Add to cart" })).toHaveCount(0);
  });

  test("series and parallel steppers, guests and sign-in", async ({ page }) => {
    await page.goto("/pack-builder");
    await page.getByRole("button", { name: "Increase series count" }).click();
    await expect(page.getByTestId("spec-sheet")).toContainText("14S6P · 84 cells");
    // Saving needs an account; the design survives the trip to the login page.
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page).toHaveURL(/\/login\?callbackUrl=/, { timeout: 20_000 });
    await page.getByTestId("demo-ravi@demo.roy").click();
    await expect(page).toHaveURL(/\/pack-builder\?.*s=14/, { timeout: 20_000 });
    await expect(page.getByTestId("spec-sheet")).toContainText("14S6P");
  });

  test("product page and Finder pre-fill the Builder", async ({ page }) => {
    await page.goto("/product/e-scooter-battery-48-v-24-ah-nmc");
    await page.getByRole("link", { name: "Customise this pack" }).click();
    await expect(page).toHaveURL(/\/pack-builder/, { timeout: 20_000 });
    await expect(page.getByTestId("spec-sheet")).toContainText("46.8 V");
    await expect(page.getByTestId("spec-sheet")).toContainText("25 Ah");

    await page.goto("/battery-finder?use=E_SCOOTER&w=1000&km=60&chem=LFP");
    await page.getByRole("link", { name: "Build a custom pack with these specs" }).first().click();
    await expect(page).toHaveURL(/\/pack-builder/, { timeout: 20_000 });
    await expect(page.getByRole("radio", { name: /LFP/, checked: true })).toBeVisible();
    await expect(page.getByTestId("spec-sheet")).toContainText("51.2 V");
  });

  test("admin changes a cell cost and the Builder price follows", async ({ page, browser }) => {
    await buildPack(page);
    await expect(price(page)).toHaveText("₹41,680");

    const admin = await adminPage(browser);
    const setCost = async (cost: string) => {
      await admin.page.goto("/admin/pack-builder");
      await admin.page.getByText(/^21700 NMC 5000 mAh ·/).click();
      const form = admin.page.getByRole("form", { name: "21700 NMC 5000 mAh" });
      await form.getByLabel("Cost per cell (₹)").fill(cost);
      await form.getByRole("button", { name: "Save cell" }).click();
      await expect(admin.page.getByText(new RegExp(`₹${cost} per cell`))).toBeVisible({
        timeout: 20_000,
      });
    };
    try {
      await setCost("400");
      await buildPack(page);
      expect(await amount(page)).toBeGreaterThan(41_680);
    } finally {
      await setCost("320");
      await admin.context.close();
    }
  });
});
