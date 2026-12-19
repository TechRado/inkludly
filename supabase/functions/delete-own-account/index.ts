import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { corsHeadersFor } from "../_shared/certificateVerification.ts";
import {
  KONTO_BUCKETS,
  KONTO_FEHLER,
  bestaetigungOk,
  eigenerRelativerPfad,
  istUnterordner,
} from "../_shared/kontoLoeschen.ts";

// Konto selbst löschen (F7). Reihenfolge:
// 1. Aufrufer aus dem JWT, nie aus dem Body.
// 2. Bestätigungswort prüfen. Admins nicht.
// 3. Daten per konto_daten_loeschen (service_role).
// 4. Dateien im eigenen Ordner aller Buckets.
// 5. Auth-Nutzer löschen, Rest geht per Kaskade.
// Keine Namen, Mails oder Inhalte in Logs oder Antworten.

function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeadersFor(req.headers.get("Origin")), "Content-Type": "application/json" },
  });
}

async function dateienImOrdner(
  service: SupabaseClient,
  bucket: string,
  userId: string,
  relativ: string,
): Promise<string[]> {
  const wurzel = relativ ? `${userId}/${relativ}` : userId;
  const dateien: string[] = [];
  let offset = 0;
  for (let runde = 0; runde < 50; runde++) {
    const { data, error } = await service.storage.from(bucket).list(wurzel, { limit: 100, offset });
    if (error || !data || data.length === 0) break;
    for (const eintrag of data) {
      const next = eigenerRelativerPfad(relativ, eintrag.name);
      if (!next) continue;
      if (istUnterordner(eintrag)) {
        dateien.push(...(await dateienImOrdner(service, bucket, userId, next)));
      } else {
        dateien.push(`${userId}/${next}`);
      }
    }
    if (data.length < 100) break;
    offset += data.length;
  }
  return dateien;
}

async function dateienLoeschen(service: SupabaseClient, userId: string): Promise<number> {
  let geloescht = 0;
  for (const bucket of KONTO_BUCKETS) {
    const pfade = await dateienImOrdner(service, bucket, userId, "");
    for (let i = 0; i < pfade.length; i += 100) {
      const teil = pfade.slice(i, i + 100);
      const { error: rmError } = await service.storage.from(bucket).remove(teil);
      if (rmError) {
        console.error("delete-own-account: datei loeschen fehlgeschlagen");
        break;
      }
      geloescht += teil.length;
    }
  }
  return geloescht;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeadersFor(req.headers.get("Origin")) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json(req, { error: KONTO_FEHLER.unauthorized }, 401);

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authHeader } } });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  const userId = userData?.user?.id;
  if (userError || !userId) return json(req, { error: KONTO_FEHLER.unauthorized }, 401);

  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  if (!bestaetigungOk(body)) return json(req, { error: KONTO_FEHLER.bestaetigung }, 400);

  const service = createClient(SUPABASE_URL, SERVICE_KEY);

  const { data: isAdmin } = await service.rpc("is_admin", { _user_id: userId });
  if (isAdmin === true) return json(req, { error: KONTO_FEHLER.admin }, 403);

  const { data: zaehler, error: dbError } = await service.rpc("konto_daten_loeschen", { _user_id: userId });
  if (dbError) {
    console.error("delete-own-account: konto_daten_loeschen fehlgeschlagen", dbError.code ?? "");
    return json(req, { error: KONTO_FEHLER.fehler }, 500);
  }

  const dateien = await dateienLoeschen(service, userId);

  const { error: authError } = await service.auth.admin.deleteUser(userId);
  if (authError) {
    console.error("delete-own-account: deleteUser fehlgeschlagen", authError.status ?? "");
    return json(req, { error: KONTO_FEHLER.fehler }, 500);
  }

  const { error: auditError } = await service.from("audit_logs").insert({
    user_id: userId,
    action: "self_delete_user",
    target_type: "user",
    target_id: userId,
    metadata: { zeilen: zaehler ?? {}, dateien },
  });
  if (auditError) {
    console.error("delete-own-account: audit_logs fehlgeschlagen", auditError.code ?? "");
  }

  return json(req, { success: true });
});
