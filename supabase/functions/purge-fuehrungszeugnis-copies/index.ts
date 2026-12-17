import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { corsHeadersFor } from "../_shared/certificateVerification.ts";
import {
  SIGHTING_REMINDER_AFTER_DAYS,
  UNPROCESSED_COPY_RETENTION_DAYS,
  copyMayBePurged,
  purgeDocumentCopy,
  retentionCallAllowed,
  sightingReminderIsDue,
  sightingReminderNotification,
} from "../_shared/fuehrungszeugnisCopy.ts";
import {
  nachweisKindForDocument,
  selectUnprocessedCopiesDue,
  sightingPurgeAllowed,
} from "../_shared/nachweise.ts";

// Seit #77 löscht diese Function nicht nur Führungszeugnisse, sondern auch
// Ausweis, Praxis- und Ausbildungsnachweise. Der Name bleibt, damit Deploy
// und Zeitplan gleich bleiben.

const BUCKET = "sitter-documents";

type DocRow = {
  id: string;
  file_path: string | null;
  document_type: string | null;
  education_label: string | null;
  sitter_profile_id: string;
  created_at: string;
  copy_purged_at: string | null;
  sighting_reminder_sent_at?: string | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeadersFor(req.headers.get("Origin")), "Content-Type": "application/json" },
  });
}

async function ownerUserId(service: SupabaseClient, sitterProfileId: string): Promise<string | null> {
  const { data: sitter } = await service
    .from("sitter_profiles")
    .select("profile_id")
    .eq("id", sitterProfileId)
    .maybeSingle();
  if (!sitter?.profile_id) return null;
  const { data: profile } = await service
    .from("profiles")
    .select("user_id")
    .eq("id", sitter.profile_id)
    .maybeSingle();
  return profile?.user_id ?? null;
}

/**
 * Eine Sammel-Erinnerung je Admin über den vorhandenen Weg (Tabelle
 * notifications, Glocke im Header). Nur die Anzahl, keine Namen, keine
 * Dokument-IDs, keine Inhalte. sighting_reminder_sent_at verhindert eine
 * zweite Erinnerung für dasselbe Dokument.
 */
async function remindAdmins(
  service: SupabaseClient,
  now: Date,
  sighted: Set<string | null>,
): Promise<{ reminded: number; error: string | null }> {
  const reminderCutoff = new Date(now.getTime() - SIGHTING_REMINDER_AFTER_DAYS * DAY_MS).toISOString();
  const { data: docs, error } = await service
    .from("sitter_documents")
    .select("id, file_path, document_type, education_label, created_at, copy_purged_at, sighting_reminder_sent_at")
    .is("copy_purged_at", null)
    .is("sighting_reminder_sent_at", null)
    .lt("created_at", reminderCutoff);
  if (error) return { reminded: 0, error: "reminder_list_failed" };

  const dueIds = ((docs ?? []) as DocRow[])
    .filter((doc) =>
      sightingReminderIsDue({
        isFuehrungszeugnis: isFuehrungszeugnis(doc.document_type, doc.education_label, doc.file_path),
        createdAt: new Date(doc.created_at),
        now,
        sighted: sighted.has(doc.id),
        alreadyPurged: Boolean(doc.copy_purged_at),
        reminderSentAt: doc.sighting_reminder_sent_at ? new Date(doc.sighting_reminder_sent_at) : null,
      })
    )
    .map((doc) => doc.id);
  if (dueIds.length === 0) return { reminded: 0, error: null };

  const { data: admins, error: adminError } = await service
    .from("user_roles")
    .select("user_id")
    .eq("role", "admin");
  if (adminError) return { reminded: 0, error: "admin_list_failed" };
  const adminIds = [...new Set((admins ?? []).map((row: { user_id: string }) => row.user_id))];
  if (adminIds.length === 0) return { reminded: 0, error: "no_admin" };

  const message = sightingReminderNotification(dueIds.length);
  const { error: insertError } = await service
    .from("notifications")
    .insert(adminIds.map((userId) => ({ user_id: userId, ...message })));
  if (insertError) return { reminded: 0, error: "notification_failed" };

  const { error: markError } = await service
    .from("sitter_documents")
    .update({ sighting_reminder_sent_at: now.toISOString() })
    .in("id", dueIds);
  if (markError) return { reminded: dueIds.length, error: "reminder_mark_failed" };
  return { reminded: dueIds.length, error: null };
}

async function purgeOne(service: SupabaseClient, doc: DocRow) {
  const owner = await ownerUserId(service, doc.sitter_profile_id);
  const allowed = copyMayBePurged({
    documentType: doc.document_type,
    educationLabel: doc.education_label,
    filePath: doc.file_path,
    ownerUserId: owner,
  });
  if (allowed.ok === false) {
    return { fileDeleted: false as const, error: allowed.error };
  }
  return purgeDocumentCopy({
    bucket: service.storage.from(BUCKET),
    filePath: doc.file_path,
    markPurged: async () => {
      const { error } = await service
        .from("sitter_documents")
        .update({ copy_purged_at: new Date().toISOString() })
        .eq("id", doc.id);
      return { error: error ? { message: error.message } : null };
    },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeadersFor(req.headers.get("Origin")) });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return json(req, { file_deleted: false, error: "missing_config" }, 500);
    }

    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return json(req, { file_deleted: false, error: "Unauthorized" }, 401);
    }

    let body: { mode?: unknown; document_id?: unknown };
    try {
      body = await req.json();
    } catch {
      return json(req, { file_deleted: false, error: "Invalid JSON" }, 400);
    }

    const service = createClient(supabaseUrl, serviceRoleKey);

    if (body.mode === "retention") {
      const allowed = await retentionCallAllowed({
        authHeader,
        serviceRoleKey,
        cronSecretHeader: req.headers.get("x-purge-cron-secret"),
        cronSecretMatches: async (candidate) => {
          const { data, error } = await service.rpc("fuehrungszeugnis_purge_cron_secret_ok", {
            _candidate: candidate,
          });
          return !error && data === true;
        },
      });
      if (!allowed) {
        return json(req, { file_deleted: false, error: "Forbidden" }, 403);
      }
      const now = new Date();
      const cutoff = new Date(now.getTime() - UNPROCESSED_COPY_RETENTION_DAYS * DAY_MS).toISOString();
      const { data: docs, error: listError } = await service
        .from("sitter_documents")
        .select("id, file_path, document_type, education_label, sitter_profile_id, created_at, copy_purged_at")
        .is("copy_purged_at", null)
        .lt("created_at", cutoff);
      if (listError) {
        return json(req, { file_deleted: false, error: listError.message }, 500);
      }
      const { data: sightings, error: sightingError } = await service
        .from("fuehrungszeugnis_sightings")
        .select("document_id");
      if (sightingError) {
        return json(req, { file_deleted: false, error: "sightings_unavailable" }, 500);
      }
      // Ohne Nachweis-Vermerke (Migration 20261216001200 fehlt) nichts löschen,
      // sonst wären bearbeitete Nachweise nicht von unbearbeiteten zu trennen.
      const { data: nachweisSightings, error: nachweisError } = await service
        .from("sitter_nachweis_sightings")
        .select("document_id");
      if (nachweisError) {
        return json(req, { file_deleted: false, error: "sightings_unavailable" }, 500);
      }
      // Übergangsfrist: Stichtag aus der Migration. Fehlt er, löscht die
      // Function von Ausweis, Praxis und Ausbildung nichts.
      const { data: cutover, error: cutoverError } = await service
        .from("nachweis_retention_cutover")
        .select("started_at")
        .eq("id", true)
        .maybeSingle();
      if (cutoverError) {
        return json(req, { file_deleted: false, error: "sightings_unavailable" }, 500);
      }
      const startedAt = cutover?.started_at ? new Date(cutover.started_at) : null;
      const sighted = new Set<string>();
      for (const row of [...(sightings ?? []), ...(nachweisSightings ?? [])] as { document_id: string | null }[]) {
        if (row.document_id) sighted.add(row.document_id);
      }
      const due = selectUnprocessedCopiesDue({
        docs: (docs ?? []) as DocRow[],
        sightedDocumentIds: sighted,
        now,
        nachweisRetentionStart: startedAt && !Number.isNaN(startedAt.getTime()) ? startedAt : null,
      });
      let removed = 0;
      const failed: { id: string; error: string }[] = [];
      for (const doc of due) {
        const result = await purgeOne(service, doc);
        if (result.fileDeleted) removed += 1;
        else failed.push({ id: doc.id, error: result.error });
      }
      const { error: attemptError, count } = await service
        .from("certificate_review_attempts")
        .delete({ count: "exact" })
        .lt("created_at", cutoff);
      const reminder = await remindAdmins(service, now, sighted);
      return json(req, {
        removed,
        failed,
        attempts_deleted: attemptError ? 0 : count ?? 0,
        attempts_error: attemptError?.message ?? null,
        reminded: reminder.reminded,
        reminder_error: reminder.error,
      });
    }

    if (body.mode !== "sighting" || typeof body.document_id !== "string") {
      return json(req, { file_deleted: false, error: "document_id is required" }, 400);
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: authError } = await authClient.auth.getUser(
      authHeader.slice("Bearer ".length),
    );
    if (authError || !userData?.user) {
      return json(req, { file_deleted: false, error: "Unauthorized" }, 401);
    }
    const { data: isAdmin, error: adminError } = await authClient.rpc("is_admin", {
      _user_id: userData.user.id,
    });
    if (adminError || isAdmin !== true) {
      return json(req, { file_deleted: false, error: "Forbidden" }, 403);
    }

    const { data: doc, error: docError } = await service
      .from("sitter_documents")
      .select("id, file_path, document_type, education_label, sitter_profile_id, created_at, copy_purged_at")
      .eq("id", body.document_id)
      .maybeSingle();
    if (docError || !doc) {
      return json(req, { file_deleted: false, error: docError?.message ?? "not_found" }, 404);
    }
    if (doc.copy_purged_at) {
      return json(req, { file_deleted: true, already_purged: true });
    }

    const kind = nachweisKindForDocument(doc.document_type, doc.education_label, doc.file_path);
    let hasNachweisSighting = false;
    if (kind && kind !== "fuehrungszeugnis") {
      const { data: rows, error: rowsError } = await service
        .from("sitter_nachweis_sightings")
        .select("id")
        .eq("document_id", doc.id)
        .limit(1);
      if (rowsError) {
        return json(req, { file_deleted: false, error: "sightings_unavailable" }, 500);
      }
      hasNachweisSighting = (rows ?? []).length > 0;
    }
    const allowed = sightingPurgeAllowed({ kind, hasNachweisSighting });
    if (allowed.ok === false) {
      return json(req, { file_deleted: false, error: allowed.error }, 409);
    }

    const result = await purgeOne(service, doc as DocRow);
    if (!result.fileDeleted) {
      return json(req, { file_deleted: false, error: result.error }, 500);
    }
    return json(req, { file_deleted: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal error";
    console.error("purge-fuehrungszeugnis-copies", message);
    return json(req, { file_deleted: false, error: "Internal error" }, 500);
  }
});
