import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { corsHeadersFor } from "../_shared/certificateVerification.ts";
import { purgeDocumentCopy } from "../_shared/fuehrungszeugnisCopy.ts";

const BUCKET = "sitter-documents";

function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeadersFor(req.headers.get("Origin")), "Content-Type": "application/json" },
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

    if (body.mode !== "sighting") {
      return json(req, { file_deleted: false, error: "unsupported_mode" }, 400);
    }
    if (typeof body.document_id !== "string") {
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

    const service = createClient(supabaseUrl, serviceRoleKey);
    const { data: doc, error: docError } = await service
      .from("sitter_documents")
      .select("id, file_path, copy_purged_at")
      .eq("id", body.document_id)
      .maybeSingle();
    if (docError || !doc) {
      return json(req, { file_deleted: false, error: docError?.message ?? "not_found" }, 404);
    }
    if (doc.copy_purged_at) {
      return json(req, { file_deleted: true, already_purged: true });
    }

    const result = await purgeDocumentCopy({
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
