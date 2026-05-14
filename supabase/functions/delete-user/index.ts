import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Verify caller
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsErr } = await userClient.auth.getClaims(token);
    if (claimsErr || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const callerId = claimsData.claims.sub as string;

    // Admin client
    const admin = createClient(SUPABASE_URL, SERVICE_KEY);

    // Check admin role
    const { data: roleRow, error: roleErr } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", callerId)
      .eq("role", "admin")
      .maybeSingle();

    if (roleErr || !roleRow) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Parse body
    let body: { userId?: string };
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userId = body.userId;
    if (!userId || typeof userId !== "string") {
      return new Response(JSON.stringify({ error: "userId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (userId === callerId) {
      return new Response(JSON.stringify({ error: "Cannot delete yourself" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Resolve profile_id for sitter_profiles cascade
    const { data: profile } = await admin
      .from("profiles")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();

    // Delete dependent rows (best-effort; ignore individual errors but collect)
    const errors: string[] = [];

    if (profile?.id) {
      const { error: spErr } = await admin
        .from("sitter_profiles")
        .delete()
        .eq("profile_id", profile.id);
      if (spErr) errors.push(`sitter_profiles: ${spErr.message}`);
    }

    const { error: prErr } = await admin
      .from("profiles_private")
      .delete()
      .eq("user_id", userId);
    if (prErr) errors.push(`profiles_private: ${prErr.message}`);

    const { error: urErr } = await admin
      .from("user_roles")
      .delete()
      .eq("user_id", userId);
    if (urErr) errors.push(`user_roles: ${urErr.message}`);

    const { error: pErr } = await admin
      .from("profiles")
      .delete()
      .eq("user_id", userId);
    if (pErr) errors.push(`profiles: ${pErr.message}`);

    // Delete auth user (this is the irreversible step)
    const { error: authErr } = await admin.auth.admin.deleteUser(userId);
    if (authErr) {
      return new Response(
        JSON.stringify({ error: `auth.deleteUser failed: ${authErr.message}`, partialErrors: errors }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Audit log
    await admin.from("audit_logs").insert({
      user_id: callerId,
      action: "admin_delete_user",
      target_type: "user",
      target_id: userId,
      metadata: { partialErrors: errors },
    });

    return new Response(
      JSON.stringify({ success: true, partialErrors: errors }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
