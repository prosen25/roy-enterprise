import { expect, test, type Page } from "@playwright/test";

const next = (page: Page) => page.getByRole("button", { name: "Next" }).click();
const finish = (page: Page) => page.getByRole("button", { name: "Show my matches" }).click();

const E_SCOOTER_LFP_40 = "E-scooter Battery 48 V (51.2 V) 40 Ah LFP";
const NMC_PACK = "/product/e-scooter-battery-48-v-24-ah-nmc";

test.describe("p3-finder", () => {
  test("vehicle path: e-scooter → requirement, matches and compatible chargers", async ({
    page,
  }) => {
    await page.goto("/battery-finder");
    await page.getByRole("radio", { name: "E-scooter / e-bike" }).check();
    await next(page);
    await page.getByRole("radio", { name: "1000 W" }).check();
    await next(page);
    await page.getByRole("slider", { name: "Range per charge" }).fill("60");
    await next(page);
    await page.getByRole("radio", { name: "Longest life (LFP)" }).check();
    await next(page);
    await finish(page);

    const need = page.getByTestId("requirement");
    await expect(need).toContainText("48 V, 1,650 Wh", { timeout: 20_000 });
    await expect(need).toContainText("26 A continuous");
    const matches = page.getByTestId("finder-match");
    await expect(matches.first()).toContainText(E_SCOOTER_LFP_40);
    expect(await matches.count()).toBeLessThanOrEqual(3);
    await expect(matches.first().getByRole("heading", { name: "Why this?" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Talk to us" })).toBeVisible();
    // The Pack Builder button waits for P4.
    await expect(page.getByRole("link", { name: /Build a custom pack/ })).toHaveCount(0);

    // Answers live in the URL, so a reload keeps the result.
    await page.reload();
    await expect(need).toContainText("1,650 Wh");

    await matches.first().getByRole("link", { name: E_SCOOTER_LFP_40 }).click();
    await expect(page.getByTestId("compatible-with")).toContainText(
      "Charger 58.4 V 10 A (16S LFP)",
    );
  });

  test("inverter path: fan, lights, TV and router for 4 hours", async ({ page }) => {
    await page.goto("/battery-finder");
    await page.getByRole("radio", { name: "Home inverter" }).check();
    await next(page);
    await page.getByLabel(/^Ceiling fan/).fill("1");
    await page.getByLabel(/^LED light/).fill("2");
    await page.getByLabel(/^TV/).fill("1");
    await page.getByLabel(/^Wi-Fi router/).fill("1");
    await next(page);
    await page.getByRole("slider", { name: "Backup hours" }).fill("4");
    await next(page);
    await next(page); // chemistry: no preference
    await finish(page); // budget: no limit

    const need = page.getByTestId("requirement");
    await expect(need).toContainText("12.8 V, 1,141 Wh", { timeout: 20_000 });
    await expect(page.getByTestId("finder-match").first()).toContainText(
      "Inverter Battery 12.8 V 100 Ah LFP",
    );
  });

  test("something else, or nothing big enough, offers a quote", async ({ page }) => {
    await page.goto("/battery-finder");
    await page.getByRole("radio", { name: "Something else" }).check();
    await next(page);
    await expect(page.getByRole("link", { name: "Talk to us" })).toBeVisible({ timeout: 20_000 });

    await page.goto("/battery-finder?use=DRONE&v=90&ah=400");
    await expect(page.getByText("No ready-made battery matches")).toBeVisible();
    await expect(page.getByTestId("finder-match")).toHaveCount(0);
  });

  test("calculators give the expected outputs", async ({ page }) => {
    await page.goto("/calculators");
    await page.getByLabel(/^Ceiling fan/).fill("2");
    await page.getByLabel("Other load (W)").fill("50");
    const backup = page.getByTestId("backup-result");
    // 200 W × 4 h ÷ (0.9 × 0.9) + 10% = 1,086 Wh
    await expect(backup).toContainText("200 W");
    await expect(backup).toContainText("1,086 Wh");
    await expect(backup).toContainText("85 Ah");
    await expect(backup.getByRole("link", { name: /Inverter Battery 12.8 V/ })).not.toHaveCount(0);

    const range = page.getByTestId("range-result");
    await expect(range).toContainText("44–60 km"); // 48 V 30 Ah LFP e-scooter
    await page.getByLabel("Pick a battery (optional)").selectOption({ label: E_SCOOTER_LFP_40 });
    await expect(range).toContainText("63–85 km");
  });

  test("compatibility picker shows ✅ / ⚠️ / ❌", async ({ page }) => {
    const verdict = page.getByTestId("compat-result").locator("[data-status]");
    const pick = (label: string) =>
      page.getByLabel("Check with your battery").selectOption({ label });

    await page.goto("/product/charger-54-6-v-5-a-13s-nmc");
    await pick("E-scooter Battery 48 V 24 Ah NMC");
    await expect(verdict).toHaveAttribute("data-status", "ok");
    await pick(E_SCOOTER_LFP_40);
    await expect(verdict).toHaveAttribute("data-status", "no");
    await expect(verdict).toContainText("Chemistry mismatch");

    // 5 A into a 105 Ah e-rickshaw pack is a slow charge; use the LFP charger for it.
    await page.goto("/product/charger-58-4-v-10-a-16s-lfp");
    await pick("E-rickshaw Battery 51.2 V 135 Ah LFP");
    await expect(verdict).toHaveAttribute("data-status", "warn");
    await expect(verdict).toContainText("Slow charge");
  });

  test("pack page lists what fits and why other chargers do not", async ({ page }) => {
    await page.goto(NMC_PACK);
    const section = page.getByTestId("compatible-with");
    await expect(section.getByRole("link", { name: "Charger 54.6 V 5 A (13S NMC)" })).toBeVisible();
    await section.getByText(/Chargers that do not fit/).click();
    await expect(
      section.getByRole("listitem").filter({ hasText: "Charger 58.4 V 10 A (16S LFP)" }),
    ).toContainText("Chemistry mismatch");
  });

  test("bought together → cart, with a warning for a mismatched charger", async ({ page }) => {
    await page.goto(NMC_PACK);
    const together = page.getByTestId("bought-together");
    await together.getByRole("button", { name: "Add all to cart" }).click();
    await expect(page.getByText(/^Added \d items? to your cart/)).toBeVisible({ timeout: 20_000 });
    await page.goto("/cart");
    await expect(page.getByTestId("cart-line").filter({ hasText: "Charger 54.6 V" })).toBeVisible();
    await expect(page.getByTestId("compat-warning")).toHaveCount(0);

    await page.goto("/product/charger-58-4-v-10-a-16s-lfp");
    await page.getByRole("button", { name: "Add to cart", exact: true }).first().click();
    await expect(page.getByTestId("mini-cart")).toBeVisible();
    await page.goto("/cart");
    await expect(page.getByTestId("compat-warning")).toContainText("Chemistry mismatch");
  });
});
