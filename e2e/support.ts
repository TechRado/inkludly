import { expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Test-PLZ fuer Eltern und Sitter, nur auf dem lokalen Stack mit Geodaten.
const E2E_PLZ = "40210";
export const password = "Inkludly-E2E-1!";

type StoredSession = { access_token: string; refresh_token: string };

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} fehlt`);
  return value;
}

export async function signUp(
  page: Page,
  roleLabel: "Familie" | "Sitter",
  email: string,
  betaCode: string,
) {
  await page.goto("/auth?signup=1");
  await page.getByRole("button", { name: roleLabel, exact: true }).click();
  await page.getByPlaceholder("Deine E-Mail").fill(email);
  await page.getByPlaceholder("Passwort").fill(password);
  await page.getByPlaceholder(/Beta-Code/).fill(betaCode);
  await page.getByRole("button", { name: /Los geht's/ }).click();
  try {
    await page.waitForURL(/\/dashboard/, { timeout: 30_000 });
  } catch {
    const text = (await page.locator("body").innerText()).slice(0, 400);
    throw new Error(
      `Signup für ${roleLabel} hat /dashboard nicht erreicht. ` +
        "Confirm email muss aus sein und der Beta-Code gültig. " +
        `Sichtbarer Text: ${text}`,
    );
  }
}

export async function login(page: Page, email: string) {
  await page.goto("/auth");
  await page.getByPlaceholder("Deine E-Mail").fill(email);
  await page.getByPlaceholder("Passwort").fill(password);
  await page.getByRole("button", { name: /Los geht's/ }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 30_000 });
}

export async function logout(page: Page) {
  await page.getByRole("button", { name: "Abmelden" }).click();
  await page.waitForURL(/\/auth/, { timeout: 15_000 });
}

export async function dismissBetaWelcome(page: Page) {
  const heading = page.getByRole("heading", { name: "Willkommen in der Beta!" });
  try {
    await heading.waitFor({ state: "visible", timeout: 4_000 });
    await page.getByRole("dialog").getByRole("button", { name: "Los geht's" }).click();
    await heading.waitFor({ state: "hidden", timeout: 5_000 });
  } catch {
    // Das Modal erscheint nur einmal pro User.
  }
}

export async function readSession(page: Page): Promise<StoredSession> {
  const session = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((entry) => entry.startsWith("sb-") && entry.endsWith("-auth-token"));
    if (!key) return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { access_token?: string; refresh_token?: string };
    if (!parsed.access_token || !parsed.refresh_token) return null;
    return { access_token: parsed.access_token, refresh_token: parsed.refresh_token };
  });
  if (!session) {
    throw new Error("Keine Supabase-Session. Confirm email ist wahrscheinlich noch an.");
  }
  return session;
}

export async function authedClient(session: StoredSession): Promise<SupabaseClient> {
  const supabase = createClient(requireEnv("STAGING_SUPABASE_URL"), requireEnv("STAGING_SUPABASE_ANON_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase.auth.setSession(session);
  if (error) throw new Error(`Session konnte nicht gesetzt werden: ${error.message}`);
  return supabase;
}

async function userId(supabase: SupabaseClient): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error(error?.message ?? "User fehlt");
  return data.user.id;
}

async function ownProfileId(supabase: SupabaseClient, id: string): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data, error } = await supabase.from("profiles").select("id").eq("user_id", id).maybeSingle();
    if (error) throw new Error(`Profil konnte nicht gelesen werden: ${error.message}`);
    if (data?.id) return data.id;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error("profiles-Zeile nach dem Signup nicht gefunden.");
}

export async function readRoles(page: Page): Promise<string[]> {
  const client = await authedClient(await readSession(page));
  const id = await userId(client);
  const { data, error } = await client.from("user_roles").select("role").eq("user_id", id);
  if (error) throw new Error(`Rollen lesen: ${error.message}`);
  return (data ?? []).map((row: { role: string }) => row.role);
}

function localAdmin(): SupabaseClient {
  if (process.env.E2E_MODE !== "local") {
    throw new Error("Die service_role-Fixture gibt es nur für den lokalen Stack.");
  }
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY fehlt.");
  return createClient(requireEnv("STAGING_SUPABASE_URL"), key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function prepareAccounts(parentPage: Page, sitterPage: Page) {
  const parent = await authedClient(await readSession(parentPage));
  const sitter = await authedClient(await readSession(sitterPage));
  const parentUserId = await userId(parent);
  const sitterUserId = await userId(sitter);
  const admin = localAdmin();

  const { error: parentRoleError } = await admin.from("user_roles").insert({ user_id: parentUserId, role: "eltern" });
  if (parentRoleError && !/duplicate|already/i.test(parentRoleError.message)) {
    throw new Error(`Eltern-Rolle (Fixture): ${parentRoleError.message}`);
  }
  const { error: sitterRoleError } = await admin.from("user_roles").insert({ user_id: sitterUserId, role: "fachkraft" });
  if (sitterRoleError && !/duplicate|already/i.test(sitterRoleError.message)) {
    throw new Error(`Sitter-Rolle (Fixture): ${sitterRoleError.message}`);
  }

  // Die Suche braucht Geodaten zur PLZ (#75). Der lokale Stack hat keine,
  // darum eine Test-PLZ mit Mittelpunkt Düsseldorf. Eltern und Sitter
  // wohnen am selben PLZ-Mittelpunkt (0 km).
  const { error: geoError } = await admin
    .from("plz_geodata")
    .upsert({ plz: E2E_PLZ, lat: 51.2277, lon: 6.7735 }, { onConflict: "plz" });
  if (geoError) throw new Error(`PLZ-Geodaten (Fixture): ${geoError.message}`);

  const { error: parentNameError } = await admin
    .from("profiles")
    .update({ full_name: "E2E Eltern", city: "Teststadt", postal_code: E2E_PLZ })
    .eq("user_id", parentUserId);
  if (parentNameError) throw new Error(`Eltern-Profil: ${parentNameError.message}`);

  const { error: childError } = await admin.from("children").insert({
    parent_id: parentUserId,
    first_name: "Lio",
  });
  if (childError) throw new Error(`Kind: ${childError.message}`);

  const { error: sitterNameError } = await admin
    .from("profiles")
    .update({ full_name: "E2E Sitter", city: "Teststadt", postal_code: E2E_PLZ })
    .eq("user_id", sitterUserId);
  if (sitterNameError) throw new Error(`Sitter-Profilname: ${sitterNameError.message}`);

  const profileId = await ownProfileId(sitter, sitterUserId);
  const { data: sitterProfile, error: profileError } = await admin
    .from("sitter_profiles")
    .insert({ profile_id: profileId, is_smoker: true, hourly_rate: 20 })
    .select("id")
    .single();
  if (profileError || !sitterProfile) throw new Error(profileError?.message ?? "Sitter-Profil fehlt");

  // Anfragen gehen nur an Sitter mit eingesehenem Führungszeugnis (F3).
  // Testdokument ohne Datei, Vermerk wie nach der Einsicht.
  const { data: fzDoc, error: fzDocError } = await admin
    .from("sitter_documents")
    .insert({
      sitter_profile_id: sitterProfile.id,
      document_type: "fuehrungszeugnis",
      file_path: `${sitterUserId}/e2e-fuehrungszeugnis.pdf`,
    })
    .select("id")
    .single();
  if (fzDocError || !fzDoc) throw new Error(`Führungszeugnis-Dokument (Fixture): ${fzDocError?.message}`);
  const heute = new Date().toISOString().slice(0, 10);
  const inEinemJahr = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);
  const { error: fzError } = await admin.from("fuehrungszeugnis_sightings").insert({
    sitter_profile_id: sitterProfile.id,
    document_id: fzDoc.id,
    viewed_at: heute,
    valid_until: inEinemJahr,
  });
  if (fzError) throw new Error(`Führungszeugnis-Vermerk (Fixture): ${fzError.message}`);

  const { error: slotError } = await admin.from("sitter_time_slots").insert({
    sitter_profile_id: sitterProfile.id,
    day_of_week: 0,
    time_slot: "vormittags",
  });
  if (slotError) throw new Error(`Zeitslot: ${slotError.message}`);

  return sitterProfile.id as string;
}

/**
 * #81: Termin des Kennenlernens in die Vergangenheit legen, damit beide "Passt es?"
 * beantworten können. Nur lokaler Stack (service_role), nie Staging oder Live.
 */
export async function kennenlernenTerminVorbei(parentPage: Page) {
  const parent = await authedClient(await readSession(parentPage));
  const parentUserId = await userId(parent);
  const admin = localAdmin();
  const { error } = await admin
    .from("kennenlernen")
    .update({ termin: new Date(Date.now() - 60 * 60 * 1000).toISOString() })
    .eq("parent_id", parentUserId);
  if (error) throw new Error(`Kennenlernen (Fixture): ${error.message}`);
}

export async function expectEuro(page: Page, amount: string) {
  await expect(page.getByText(new RegExp(`${amount.replace(".", "\\.")}\\s*€`)).first()).toBeVisible();
}
