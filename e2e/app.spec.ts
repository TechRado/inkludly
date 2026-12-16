import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { dismissBetaWelcome, expectEuro, login, logout, prepareAccounts, readRoles, signUp } from "./support";

const hasDatabase = Boolean(
  process.env.STAGING_SUPABASE_URL &&
    process.env.STAGING_SUPABASE_ANON_KEY &&
    process.env.STAGING_BETA_CODE_PARENT &&
    process.env.STAGING_BETA_CODE_SITTER,
);

test.describe.configure({ mode: "serial" });
test.skip(!hasDatabase, "Keine Testdatenbank gesetzt. Der CI-Job startet sie, bevor Playwright läuft.");

let parentContext: BrowserContext;
let sitterContext: BrowserContext;
let parentPage: Page;
let sitterPage: Page;
let parentEmail = "";
let sitterEmail = "";

test.beforeAll(async ({ browser }) => {
  parentContext = await browser.newContext();
  sitterContext = await browser.newContext();
  parentPage = await parentContext.newPage();
  sitterPage = await sitterContext.newPage();
});

test.afterAll(async () => {
  await parentContext?.close();
  await sitterContext?.close();
});

test("registriert ein Elternteil", async () => {
  parentEmail = `ci-e2e-parent-${Date.now()}@example.com`;
  console.log(`Eltern-Testkonto: ${parentEmail}`);
  await signUp(parentPage, "Familie", parentEmail, process.env.STAGING_BETA_CODE_PARENT!);
  await dismissBetaWelcome(parentPage);
  await expect(parentPage).toHaveURL(/\/dashboard/);
});

test("registriert einen Sitter", async () => {
  sitterEmail = `ci-e2e-sitter-${Date.now()}@example.com`;
  console.log(`Sitter-Testkonto: ${sitterEmail}`);
  await signUp(sitterPage, "Sitter", sitterEmail, process.env.STAGING_BETA_CODE_SITTER!);
  await dismissBetaWelcome(sitterPage);
  await expect(sitterPage).toHaveURL(/\/dashboard/);
});

test.fixme("aktivieren nach #8: Trigger setzt eltern und fachkraft", async () => {
  expect(await readRoles(parentPage)).toContain("eltern");
  expect(await readRoles(sitterPage)).toContain("fachkraft");
});

test("loggt sich aus und wieder ein", async () => {
  await logout(parentPage);
  await login(parentPage, parentEmail);
  await dismissBetaWelcome(parentPage);
  await expect(parentPage).toHaveURL(/\/dashboard/);
  await expect(parentPage.getByRole("button", { name: "Abmelden" })).toBeVisible();
});

test("sucht und filtert Sitter und öffnet das Profil", async () => {
  await prepareAccounts(parentPage, sitterPage);
  await parentPage.goto("/suche");
  await parentPage.getByPlaceholder("Stadt oder Name...").fill("E2E Sitter");
  await expect(parentPage.getByRole("heading", { name: "E2E Sitter" })).toBeVisible();

  await parentPage.getByRole("button", { name: "Nichtraucher" }).click();
  await expect(parentPage.getByRole("heading", { name: "Keine Fachkräfte gefunden" })).toBeVisible();

  await parentPage.getByRole("button", { name: "Filter zurücksetzen" }).click();
  await expect(parentPage.getByRole("heading", { name: "E2E Sitter" })).toBeVisible();
  await parentPage.getByRole("button", { name: /Mehr erfahren|Profil ansehen|Jetzt anfragen/ }).click();
  await expect(parentPage).toHaveURL(/\/fachkraft\//);
  await expect(parentPage.getByRole("button", { name: "Jetzt anfragen" })).toBeVisible();
});

test("sendet eine Buchungsanfrage und der Sitter nimmt sie an", async () => {
  await parentPage.getByRole("button", { name: "Jetzt anfragen" }).click();
  await expect(parentPage.getByRole("heading", { name: "Verfügbarkeit" })).toBeVisible();
  await parentPage.getByRole("dialog").locator("button", { hasText: "✓" }).first().click();
  await parentPage.getByRole("button", { name: "Verbindliche Anfrage senden" }).click();
  await expect(parentPage.getByText("Anfrage gesendet!")).toBeVisible();

  await sitterPage.goto("/dashboard");
  await dismissBetaWelcome(sitterPage);
  await expect(sitterPage.getByText(/offene Anfrage/)).toBeVisible();
  await sitterPage.getByRole("button", { name: "Zusagen" }).click();
  await expect(sitterPage.getByText("Termin bestätigt")).toBeVisible();
});

test("lädt den Budget-Rechner und rechnet", async () => {
  await parentPage.goto("/budget-wizard");
  await expectEuro(parentPage, "5.111");

  await parentPage.getByRole("button", { name: /PG 3/ }).click();
  await expect(parentPage.getByRole("heading", { name: "Dein Entlastungsbetrag" })).toBeVisible();
  await expect(parentPage.getByText("Bis zu 131 € pro Monat für anerkannte Entlastungsangebote, Erstattung über deine Pflegekasse.")).toBeVisible();
  await parentPage.getByRole("button", { name: /Noch gar nicht/ }).click();
  await expect(
    parentPage.getByText(
      "Ob dein Sitter darüber erstattet werden kann, hängt davon ab, ob er in deinem Bundesland als Angebot zur Unterstützung im Alltag anerkannt ist. Frag deine Pflegekasse.",
    ),
  ).toBeVisible();
  await expect(parentPage.getByRole("heading", { name: /Sitter-Budget/ })).toBeVisible();
  await parentPage.getByRole("button", { name: "Noch nicht", exact: true }).click();
  await expect(parentPage.getByRole("heading", { name: /weniger als 30 h/ })).toBeVisible();
  await parentPage.getByRole("button", { name: "Nein", exact: true }).click();

  await expect(parentPage.getByText("Dein voraussichtliches Jahres-Potenzial")).toBeVisible();
  await expectEuro(parentPage, "5.111");
  await expectEuro(parentPage, "1.572");
  await expectEuro(parentPage, "3.539");
  await expect(parentPage.getByRole("button", { name: /Speichern & zum Dashboard/ })).toBeVisible();
});
