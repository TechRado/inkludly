import { expect, test } from "@playwright/test";

const liveUrl = process.env.LIVE_URL || "https://inkludly.de";

test.use({ baseURL: liveUrl });

test("Startseite lädt", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBeTruthy();
  await expect(page.getByRole("heading", { name: /Betreuung/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Betreuung finden/ })).toBeVisible();
});

test("Login-Seite lädt, ohne etwas abzuschicken", async ({ page }) => {
  const response = await page.goto("/login");
  expect(response?.ok()).toBeTruthy();
  await expect(page.getByPlaceholder("Deine E-Mail")).toBeVisible();
  await expect(page.getByPlaceholder("Passwort")).toBeVisible();
  await expect(page.getByRole("button", { name: /Los geht's/ })).toBeVisible();
});

test("Rechner-Route antwortet, ohne Anmeldung und ohne Speichern", async ({ page }) => {
  await page.goto("/budget-wizard");
  const calculator = page.getByText(/5\.039\s*€/);
  const login = page.getByPlaceholder("Deine E-Mail");
  await expect(calculator.or(login)).toBeVisible();
  if (await calculator.isVisible()) {
    await page.getByRole("button", { name: /PG 3/ }).click();
    await expect(page.getByRole("heading", { name: "Dein Entlastungsbetrag" })).toBeVisible();
  }
  await expect(page.getByRole("button", { name: /Speichern & zum Dashboard/ })).toHaveCount(0);
});
