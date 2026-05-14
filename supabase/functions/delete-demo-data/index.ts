import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    // --- AuthN: get caller user id from JWT
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return json({ error: "Unauthorized" }, 401);
    }
    const userClient = createClient(SUPABASE_URL, ANON, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) return json({ error: "Unauthorized" }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    // --- AuthZ: must be admin
    const { data: roleRows } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userData.user.id)
      .eq("role", "admin");
    if (!roleRows || roleRows.length === 0) {
      return json({ error: "Forbidden – admin only" }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const mode: "preview" | "delete" = body?.mode === "delete" ? "delete" : "preview";

    // --- Discover demo data scope
    const { data: demoProfiles, error: profErr } = await admin
      .from("profiles")
      .select("id, user_id, full_name")
      .like("full_name", "[DEMO] %");
    if (profErr) return json({ error: profErr.message }, 500);

    const profileIds = (demoProfiles ?? []).map((p) => p.id);
    const userIds = (demoProfiles ?? []).map((p) => p.user_id);

    let sitterProfileIds: string[] = [];
    if (profileIds.length > 0) {
      const { data: sps } = await admin
        .from("sitter_profiles")
        .select("id")
        .in("profile_id", profileIds);
      sitterProfileIds = (sps ?? []).map((r) => r.id);
    }

    // --- Count helper (preview)
    async function countIn(table: string, col: string, ids: string[]) {
      if (ids.length === 0) return 0;
      const { count } = await admin.from(table).select("*", { count: "exact", head: true }).in(col, ids);
      return count ?? 0;
    }

    const counts = {
      profiles: profileIds.length,
      auth_users: userIds.length,
      sitter_profiles: sitterProfileIds.length,
      sitter_care_competencies: await countIn("sitter_care_competencies", "sitter_profile_id", sitterProfileIds),
      sitter_special_skills: await countIn("sitter_special_skills", "sitter_profile_id", sitterProfileIds),
      sitter_educations: await countIn("sitter_educations", "sitter_profile_id", sitterProfileIds),
      sitter_documents: await countIn("sitter_documents", "sitter_profile_id", sitterProfileIds),
      sitter_profile_specializations: await countIn("sitter_profile_specializations", "sitter_profile_id", sitterProfileIds),
      sitter_profile_views: await countIn("sitter_profile_views", "sitter_profile_id", sitterProfileIds),
      availability_slots: await countIn("availability_slots", "sitter_profile_id", sitterProfileIds),
      sitter_availability_slots: await countIn("sitter_availability_slots", "sitter_profile_id", sitterProfileIds),
      sitter_care_suggestions: await countIn("ai_skill_suggestions", "sitter_profile_id", sitterProfileIds),
      favorites: await countIn("favorites", "sitter_profile_id", sitterProfileIds),
      bookings: await countIn("bookings", "sitter_profile_id", sitterProfileIds),
      reviews: await countIn("reviews", "sitter_profile_id", sitterProfileIds),
      sitter_profiles_private: await countIn("sitter_profiles_private", "sitter_profile_id", sitterProfileIds),
      profiles_private: await countIn("profiles_private", "profile_id", profileIds),
      user_roles: await countIn("user_roles", "user_id", userIds),
    };

    if (mode === "preview") {
      return json({
        mode: "preview",
        sitters: (demoProfiles ?? []).map((p) => ({ id: p.id, full_name: p.full_name })),
        counts,
      });
    }

    // --- DELETE in dependency order ---
    const errors: string[] = [];
    async function del(table: string, col: string, ids: string[]) {
      if (ids.length === 0) return;
      const { error } = await admin.from(table).delete().in(col, ids);
      if (error) errors.push(`${table}: ${error.message}`);
    }

    // sitter-scoped
    await del("ai_skill_suggestions", "sitter_profile_id", sitterProfileIds);
    await del("sitter_care_competencies", "sitter_profile_id", sitterProfileIds);
    await del("sitter_special_skills", "sitter_profile_id", sitterProfileIds);
    await del("sitter_educations", "sitter_profile_id", sitterProfileIds);
    await del("sitter_documents", "sitter_profile_id", sitterProfileIds);
    await del("sitter_profile_specializations", "sitter_profile_id", sitterProfileIds);
    await del("sitter_profile_views", "sitter_profile_id", sitterProfileIds);
    await del("availability_slots", "sitter_profile_id", sitterProfileIds);
    await del("sitter_availability_slots", "sitter_profile_id", sitterProfileIds);
    await del("favorites", "sitter_profile_id", sitterProfileIds);
    await del("reviews", "sitter_profile_id", sitterProfileIds);
    await del("bookings", "sitter_profile_id", sitterProfileIds);
    await del("sitter_profiles_private", "sitter_profile_id", sitterProfileIds);
    await del("sitter_profiles", "id", sitterProfileIds);

    // profile-scoped
    await del("profiles_private", "profile_id", profileIds);
    await del("user_roles", "user_id", userIds);
    await del("profiles", "id", profileIds);

    // auth.users via admin API
    let deletedAuth = 0;
    for (const uid of userIds) {
      const { error } = await admin.auth.admin.deleteUser(uid);
      if (error) errors.push(`auth.users(${uid}): ${error.message}`);
      else deletedAuth++;
    }

    return json({
      mode: "delete",
      counts,
      deleted_auth_users: deletedAuth,
      errors,
      ok: errors.length === 0,
    });
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
