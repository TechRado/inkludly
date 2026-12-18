import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import {
  dismissBetaWelcome,
  kennenlernenTerminVorbei,
  login,
  logout,
  prepareAccounts,
  readRoles,
  signUp,
} from "./support";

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
  // #81: Vor dem ersten Einsatz steht das Kennenlernen, "Jetzt anfragen" ist noch zu.
  await expect(parentPage.getByRole("region", { name: "Kennenlernen" })).toBeVisible();
  await expect(parentPage.getByRole("button", { name: "Jetzt anfragen" })).toHaveCount(0);
});

test("Kennenlernen: anfragen, annehmen, beide sagen Ja", async () => {
  const sitterUrl = parentPage.url();
  const termin = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const lokal = `${termin.getFullYear()}-${String(termin.getMonth() + 1).padStart(2, "0")}-${String(termin.getDate()).padStart(2, "0")}T16:00`;
  await parentPage.getByLabel("Termin").fill(lokal);
  await parentPage.getByRole("button", { name: "Kennenlernen anfragen" }).click();
  await expect(parentPage.getByText(/Euer Vorschlag/)).toBeVisible();

  await sitterPage.goto("/dashboard");
  await dismissBetaWelcome(sitterPage);
  const karte = sitterPage.getByRole("region", { name: "Kennenlernen" });
  await karte.getByRole("button", { name: "Annehmen" }).click();
  await expect(karte.getByText(/Termin steht/)).toBeVisible();

  await kennenlernenTerminVorbei(parentPage);

  await parentPage.goto(sitterUrl);
  await parentPage.getByRole("button", { name: "Ja", exact: true }).click();
  await expect(parentPage.getByText(/Die Antwort von .* fehlt noch/)).toBeVisible();

  await sitterPage.reload();
  await sitterPage.getByRole("region", { name: "Kennenlernen" }).getByRole("button", { name: "Ja", exact: true }).click();

  await parentPage.reload();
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

  await parentPage.getByRole("button", { name: /PG 3/ }).click();
  await expect(parentPage.getByRole("heading", { name: "Dein Entlastungsbetrag" })).toBeVisible();
  await expect(
    parentPage.getByText("Bis zu 131 € pro Monat für anerkannte Entlastungsangebote, Erstattung über deine Pflegekasse."),
  ).toHaveCount(0);
  await parentPage.getByRole("button", { name: /Noch gar nicht/ }).click();
  await expect(
    parentPage.getByText(
      "Über die Verhinderungspflege kann die Pflegekasse die Kosten für einen Sitter erstatten. Wie viel 2027 möglich ist, zeigen wir dir, sobald die neuen Regeln feststehen.",
    ),
  ).toBeVisible();
  await expect(parentPage.getByRole("heading", { name: /Sitter-Budget/ })).toBeVisible();
  await parentPage.getByRole("button", { name: "Noch nicht", exact: true }).click();
  await expect(parentPage.getByRole("heading", { name: /weniger als 30 h/ })).toBeVisible();
  await parentPage.getByRole("button", { name: "Nein", exact: true }).click();

  await expect(parentPage.getByText("Der Rechner für 2027 wird gerade aktualisiert.")).toBeVisible();
  await expect(parentPage.getByRole("button", { name: /Speichern & zum Dashboard/ })).toBeVisible();
});
