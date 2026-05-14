// supabase/functions/encrypt-field/index.ts
//
// Phase 2: SINGLE source of truth for field-level encryption.
// AES-GCM + PBKDF2 with the pepper from the ENCRYPTION_KEY secret.
// The client-side legacy fallback has been removed — all encrypt/decrypt
// goes through this function. Algorithm is unchanged, so existing `enc:`
// blobs (originally created via the legacy client path with the same pepper)
// continue to decrypt correctly.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// --- Module-level cache: pepper read once per cold start ---
let cachedPepper: string | null = null;
function getPepper(): string {
  if (cachedPepper !== null) return cachedPepper;
  const v = Deno.env.get("ENCRYPTION_KEY");
  if (!v) throw new Error("ENCRYPTION_KEY secret is not configured");
  cachedPepper = v;
  return v;
}

// Per-(user, salt) CryptoKey cache — avoids repeating PBKDF2 (100k iterations)
// for every value in a batch. Key is `${userId}:${base64(salt)}`.
const keyCache = new Map<string, CryptoKey>();

const LEGACY_SALT = new TextEncoder().encode("spezialsitter-salt-v1");
const SALT_LEN = 16;
const IV_LEN = 12;

function bytesToBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

async function deriveKey(userId: string, salt: Uint8Array): Promise<CryptoKey> {
  const cacheKey = `${userId}:${bytesToBase64(salt)}`;
  const cached = keyCache.get(cacheKey);
  if (cached) return cached;
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(`${userId}:${getPepper()}`),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: 100_000,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  keyCache.set(cacheKey, key);
  return key;
}

async function encryptOne(text: string, userId: string): Promise<string> {
  if (!text) return text;
  // Already encrypted — pass through (idempotent)
  if (text.startsWith("enc:")) return text;
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LEN));
  const key = await deriveKey(userId, salt);
  const iv = crypto.getRandomValues(new Uint8Array(IV_LEN));
  const enc = new TextEncoder();
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    enc.encode(text),
  );
  const ctBytes = new Uint8Array(ciphertext);
  // New format: salt(16) + iv(12) + ciphertext
  const combined = new Uint8Array(SALT_LEN + IV_LEN + ctBytes.length);
  combined.set(salt, 0);
  combined.set(iv, SALT_LEN);
  combined.set(ctBytes, SALT_LEN + IV_LEN);
  return `enc:${bytesToBase64(combined)}`;
}

async function tryDecrypt(
  bytes: Uint8Array,
  userId: string,
  salt: Uint8Array,
  ivOffset: number,
): Promise<string | null> {
  try {
    const key = await deriveKey(userId, salt);
    const iv = bytes.slice(ivOffset, ivOffset + IV_LEN);
    const ciphertext = bytes.slice(ivOffset + IV_LEN);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      ciphertext,
    );
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}

async function decryptOne(hash: string, userId: string): Promise<string | null> {
  if (!hash) return hash;
  if (!hash.startsWith("enc:")) return hash;
  const raw = atob(hash.slice(4));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);

  // New format: salt(16) + iv(12) + ciphertext (min ciphertext+tag = 16 → total ≥ 44)
  if (bytes.length >= SALT_LEN + IV_LEN + 16) {
    const salt = bytes.slice(0, SALT_LEN);
    const newResult = await tryDecrypt(bytes, userId, salt, SALT_LEN);
    if (newResult !== null) return newResult;
  }

  // Backwards-compat: legacy format iv(12) + ciphertext with static salt
  return tryDecrypt(bytes, userId, LEGACY_SALT, 0);
}

interface RequestBody {
  action: "encrypt" | "decrypt";
  values: string[];
  userId: string;
}

function jsonError(message: string, status = 400): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonError("Method not allowed", 405);
  }

  // --- Auth: verify JWT and bind userId to the token's subject ---
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return jsonError("Unauthorized", 401);
  }
  const token = authHeader.slice("Bearer ".length);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );

  const { data: userData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !userData?.user) {
    return jsonError("Unauthorized", 401);
  }
  const authUserId = userData.user.id;

  // --- Parse + validate body ---
  let body: RequestBody;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body");
  }

  if (body.action !== "encrypt" && body.action !== "decrypt") {
    return jsonError("action must be 'encrypt' or 'decrypt'");
  }
  if (!Array.isArray(body.values)) {
    return jsonError("values must be an array of strings");
  }
  if (body.values.length > 100) {
    return jsonError("values array too large (max 100)");
  }
  if (!body.values.every((v) => typeof v === "string")) {
    return jsonError("values must contain only strings");
  }
  if (typeof body.userId !== "string" || !body.userId) {
    return jsonError("userId is required");
  }

  // STRICT: user can only operate on their own data.
  if (body.userId !== authUserId) {
    return jsonError("userId does not match authenticated user", 403);
  }

  // --- Process ---
  // Returns { results: Array<string | null> }.
  // For encrypt: each result is the `enc:` blob (never null).
  // For decrypt: null indicates a decryption failure (wrong key / corrupted),
  // letting callers distinguish failures from legitimately-empty values.
  try {
    const op = body.action === "encrypt" ? encryptOne : decryptOne;
    const results = await Promise.all(
      body.values.map((v) => op(v, body.userId)),
    );
    const safeResults = results.map((r) => r ?? null);
    return new Response(JSON.stringify({ results: safeResults }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[encrypt-field] error:", err);
    return jsonError("Internal error", 500);
  }
});
