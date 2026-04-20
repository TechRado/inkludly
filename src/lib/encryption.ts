/**
 * Field-Level Encryption (AES-GCM) for Art. 9 DSGVO sensitive data.
 *
 * Phase 1 of pepper migration:
 * - PRIMARY path: Supabase Edge Function `encrypt-field` (pepper lives in
 *   the ENCRYPTION_KEY secret, server-side only).
 * - FALLBACK path: client-side crypto using the legacy bundle pepper.
 *   Same algorithm, same pepper value as the edge function — output is
 *   byte-compatible. Used when the edge function is unreachable
 *   (network error, cold-start timeout, transient logout).
 *
 * Phase 2 (later) will remove the bundle pepper entirely once we're
 * confident the edge function is stable and existing blobs have been
 * re-encrypted.
 */

import { supabase } from "@/integrations/supabase/client";

// ⚠️ LEGACY PEPPER — kept for fallback decryption of existing `enc:` blobs.
// Must match the ENCRYPTION_KEY secret byte-for-byte during Phase 1.
// Will be removed in Phase 2.
const LEGACY_PEPPER = "SpezialSitter_2024_AES256_SecureKey_v1_xK9mQ7pL3nW8jR2";

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function isEncrypted(value: string | null | undefined): boolean {
  return typeof value === "string" && value.startsWith("enc:");
}

export async function encryptField(text: string, userId: string): Promise<string> {
  if (!text) return text;
  // Idempotent — never double-encrypt.
  if (text.startsWith("enc:")) return text;

  const viaEdge = await callEdgeFunction("encrypt", [text], userId);
  if (viaEdge && typeof viaEdge[0] === "string") return viaEdge[0];

  // Fallback: client-side legacy crypto (same pepper, same algorithm).
  console.warn("[encryption] edge function unavailable, falling back to client-side encrypt");
  return legacyEncrypt(text, userId);
}

export async function decryptField(hash: string, userId: string): Promise<string | null> {
  if (!hash) return hash;
  if (!hash.startsWith("enc:")) return hash;

  const viaEdge = await callEdgeFunction("decrypt", [hash], userId);
  if (viaEdge) {
    // Server returns null for decryption failure — try legacy as a last resort
    // (e.g. blob was encrypted with a different pepper version in the past).
    if (viaEdge[0] !== null) return viaEdge[0];
  }

  // Fallback: client-side legacy crypto.
  if (!viaEdge) {
    console.warn("[encryption] edge function unavailable, falling back to client-side decrypt");
  }
  return legacyDecrypt(hash, userId);
}

/**
 * Batch decrypt. Single round-trip to the edge function for the whole map.
 * Failed decryptions become "🔒 Verschlüsselt".
 */
export async function decryptFields(
  fields: Record<string, string | null | undefined>,
  userId: string
): Promise<Record<string, string>> {
  const entries = Object.entries(fields);

  // Partition: only `enc:` values need the round-trip.
  const toDecrypt: { key: string; value: string }[] = [];
  const passthrough: Record<string, string> = {};
  for (const [key, value] of entries) {
    if (!value) {
      passthrough[key] = value ?? "";
    } else if (!value.startsWith("enc:")) {
      passthrough[key] = value;
    } else {
      toDecrypt.push({ key, value });
    }
  }

  const result: Record<string, string> = { ...passthrough };
  if (toDecrypt.length === 0) return result;

  const values = toDecrypt.map((e) => e.value);
  const viaEdge = await callEdgeFunction("decrypt", values, userId);

  if (viaEdge) {
    // Edge succeeded for the batch — fill in, falling back per-item on null.
    await Promise.all(
      toDecrypt.map(async ({ key, value }, i) => {
        const serverPlain = viaEdge[i];
        if (typeof serverPlain === "string") {
          result[key] = serverPlain;
          return;
        }
        // Server returned null (decryption failed server-side) — try legacy.
        const legacy = await legacyDecrypt(value, userId);
        result[key] = legacy ?? "🔒 Verschlüsselt";
      })
    );
  } else {
    // Edge unreachable — full client-side fallback.
    console.warn("[encryption] edge function unavailable, batch falling back to client-side decrypt");
    await Promise.all(
      toDecrypt.map(async ({ key, value }) => {
        const plain = await legacyDecrypt(value, userId);
        result[key] = plain ?? "🔒 Verschlüsselt";
      })
    );
  }

  return result;
}

// ---------------------------------------------------------------------------
// Edge function transport
// ---------------------------------------------------------------------------

/**
 * Calls the `encrypt-field` edge function.
 * Returns the `results` array on success, or `null` if the call failed
 * (network error, no session, non-2xx) so callers can fall back.
 */
async function callEdgeFunction(
  action: "encrypt" | "decrypt",
  values: string[],
  userId: string
): Promise<Array<string | null> | null> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return null;

    const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/encrypt-field`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ action, values, userId }),
    });

    if (!res.ok) {
      console.error("[encryption] edge function returned", res.status);
      return null;
    }
    const json = (await res.json()) as { results?: Array<string | null> };
    return Array.isArray(json.results) ? json.results : null;
  } catch (err) {
    console.error("[encryption] edge function call threw:", err);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Legacy client-side crypto (fallback only)
// Identical algorithm to the edge function; kept inline to avoid an extra
// file for Phase 1. Removed entirely in Phase 2.
// ---------------------------------------------------------------------------

async function legacyDeriveKey(userId: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(`${userId}:${LEGACY_PEPPER}`),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: enc.encode("spezialsitter-salt-v1"),
      iterations: 100_000,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function legacyEncrypt(text: string, userId: string): Promise<string> {
  const key = await legacyDeriveKey(userId);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = new TextEncoder();
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    enc.encode(text)
  );
  const combined = new Uint8Array(iv.length + new Uint8Array(ciphertext).length);
  combined.set(iv);
  combined.set(new Uint8Array(ciphertext), iv.length);
  return `enc:${btoa(String.fromCharCode(...combined))}`;
}

async function legacyDecrypt(hash: string, userId: string): Promise<string | null> {
  if (!hash.startsWith("enc:")) return hash;
  try {
    const key = await legacyDeriveKey(userId);
    const raw = atob(hash.slice(4));
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const iv = bytes.slice(0, 12);
    const ciphertext = bytes.slice(12);
    const plainBuffer = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      ciphertext
    );
    return new TextDecoder().decode(plainBuffer);
  } catch {
    return null;
  }
}
