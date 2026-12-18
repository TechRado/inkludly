import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { corsHeadersFor } from "../_shared/certificateVerification.ts";
import { KONTO_BUCKETS, KONTO_FEHLER, bestaetigungOk, eigenePfade } from "../_shared/kontoLoeschen.ts";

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

async function dateienLoeschen(service: SupabaseClient, userId: string): Promise<number> {
  let geloescht = 0;
  for (const bucket of KONTO_BUCKETS) {
    for (let runde = 0; runde < 20; runde++) {
      const { data, error } = await service.storage.from(bucket).list(userId, { limit: 100 });
      if (error || !data || data.length === 0) break;
      const pfade = eigenePfade(userId, data.map((d) => d.name));
      if (pfade.length === 0) break;
      const { error: rmError } = await service.storage.from(bucket).remove(pfade);
      if (rmError) break;
      geloescht += pfade.length;
      if (data.length < 100) break;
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

  await service.from("audit_logs").insert({
    user_id: userId,
    action: "self_delete_user",
    target_type: "user",
    target_id: userId,
    metadata: { zeilen: zaehler ?? {}, dateien },
  });

  return json(req, { success: true });
});
