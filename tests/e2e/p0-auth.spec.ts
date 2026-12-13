import { expect, test } from "@playwright/test";

const unique = () => `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@test.roy`;

test.describe("p0-auth", () => {
  test("register → log out → log in → log out", async ({ page }) => {
    const email = unique();
    await page.goto("/register");
    await page.getByLabel("Full name").fill("E2E User");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("abcdefg1");
    await page.getByRole("button", { name: "Create account" }).click();
    // Generous timeout: cold server (bcrypt + first DB connection).
    await expect(page).toHaveURL(/\/account$/, { timeout: 20_000 });
    await expect(page.getByRole("heading", { name: /Welcome, E2E User/ })).toBeVisible();

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();

    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("abcdefg1");
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(page).toHaveURL(/\/account$/);
    await page.getByRole("button", { name: "Log out" }).click();
    // Wait for the log-out action to finish; navigating earlier cancels it and keeps the session.
    await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login\?callbackUrl=%2Faccount/);
  });

  test("registration validates password, phone and duplicate email", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Full name").fill("Bad Pass");
    await page.getByLabel("Email").fill(unique());
    await page.getByLabel("Password").fill("nodigitshere");
    await page.getByLabel(/Mobile number/).fill("12345");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Password must contain at least 1 number.")).toBeVisible();
    await expect(page.getByText("Enter a 10-digit Indian mobile number.")).toBeVisible();

    await page.getByLabel("Full name").fill("Bad Pass"); // React resets the form after a submit
    await page.getByLabel("Email").fill("ravi@demo.roy");
    await page.getByLabel("Password").fill("abcdefg1");
    await page.getByLabel(/Mobile number/).fill("");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("An account with this email already exists.")).toBeVisible();
  });

  test("wrong password shows an error", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("ravi@demo.roy");
    await page.getByLabel("Password").fill("wrong-pass1");
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(page.getByText("Incorrect email or password.")).toBeVisible();
  });

  test("demo picker: Ravi can open /account but is blocked from /admin", async ({ page }) => {
    await page.goto("/login");
    await page.getByTestId("demo-ravi@demo.roy").click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole("heading", { name: /Welcome, Ravi/ })).toBeVisible();

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/account\?denied=admin/);
    await expect(page.getByRole("alert").filter({ hasText: "do not have access" })).toBeVisible();

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
  });

  test("demo picker: admin can open /admin", async ({ page }) => {
    await page.goto("/login");
    await page.getByTestId("demo-admin@demo.roy").click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { name: "Admin dashboard" })).toBeVisible();
  });

  test("guest visiting /admin is sent to login", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fadmin/);
  });

  test("open-redirect callbackUrl is ignored", async ({ page }) => {
    await page.goto("/login?callbackUrl=https%3A%2F%2Fevil.example");
    await page.getByLabel("Email").fill("ravi@demo.roy");
    await page.getByLabel("Password").fill("Demo@1234");
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(page).toHaveURL(/localhost:\d+\/account$/);
  });
});
