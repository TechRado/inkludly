/**
 * Field-Level Encryption (AES-GCM) for Art. 9 DSGVO sensitive data.
 *
 * Phase 2 (current): the `encrypt-field` Edge Function is the single source
 * of truth for crypto. The pepper lives only in the ENCRYPTION_KEY secret
 * server-side. No bundle-side pepper, no client-side fallback.
 *
 * If the edge function is unreachable, encryption/decryption FAILS LOUD —
 * we never silently substitute a different key path. Callers handle the
 * error (typically by showing "🔒 Verschlüsselt" and retrying later).
 */

import { supabase } from "@/integrations/supabase/client";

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

  const results = await callEdgeFunction("encrypt", [text], userId);
  if (!results || typeof results[0] !== "string") {
    throw new Error("[encryption] encrypt failed: edge function unavailable");
  }
  return results[0];
}

export async function decryptField(hash: string, userId: string): Promise<string | null> {
  if (!hash) return hash;
  if (!hash.startsWith("enc:")) return hash;

  const results = await callEdgeFunction("decrypt", [hash], userId);
  if (!results) {
    // Edge unreachable — surface as null so UI can show a placeholder.
    return null;
  }
  // Server returns null on decryption failure (wrong key / corrupted blob).
  return results[0];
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
  const results = await callEdgeFunction("decrypt", values, userId);

  if (!results) {
    // Edge unreachable — placeholder for every encrypted field.
    for (const { key } of toDecrypt) {
      result[key] = "🔒 Verschlüsselt";
    }
    return result;
  }

  toDecrypt.forEach(({ key }, i) => {
    const plain = results[i];
    result[key] = typeof plain === "string" ? plain : "🔒 Verschlüsselt";
  });

  return result;
}

// ---------------------------------------------------------------------------
// Edge function transport
// ---------------------------------------------------------------------------

/**
 * Calls the `encrypt-field` edge function.
 * Returns the `results` array on success, or `null` if the call failed
 * (network error, no session, non-2xx). Callers decide how to surface that.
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
