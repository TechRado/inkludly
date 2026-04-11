/**
 * Field-Level Encryption (AES-GCM) for Art. 9 DSGVO sensitive data.
 * Key derived from user ID + VITE_ENCRYPTION_SECRET via PBKDF2.
 */

const ENCRYPTION_SECRET = import.meta.env.VITE_ENCRYPTION_SECRET || "spezialsitter-default-key-change-me";

async function deriveKey(userId: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(`${userId}:${ENCRYPTION_SECRET}`),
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

/**
 * Encrypts a plaintext string. Returns a base64-encoded string containing IV + ciphertext.
 */
export async function encryptField(text: string, userId: string): Promise<string> {
  if (!text) return text;
  const key = await deriveKey(userId);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = new TextEncoder();
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    enc.encode(text)
  );
  // Combine IV + ciphertext into a single buffer
  const combined = new Uint8Array(iv.length + new Uint8Array(ciphertext).length);
  combined.set(iv);
  combined.set(new Uint8Array(ciphertext), iv.length);
  return `enc:${btoa(String.fromCharCode(...combined))}`;
}

/**
 * Decrypts a previously encrypted string. Returns plaintext.
 * If decryption fails (wrong key, corrupted data), returns null.
 */
export async function decryptField(hash: string, userId: string): Promise<string | null> {
  if (!hash) return hash;
  // Not encrypted — return as-is
  if (!hash.startsWith("enc:")) return hash;
  try {
    const key = await deriveKey(userId);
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

/**
 * Checks if a value is encrypted (starts with "enc:" prefix).
 */
export function isEncrypted(value: string | null | undefined): boolean {
  return typeof value === "string" && value.startsWith("enc:");
}

/**
 * Batch decrypt multiple fields. Returns a map of field names to decrypted values.
 * Failed decryptions return "🔒 Verschlüsselt".
 */
export async function decryptFields(
  fields: Record<string, string | null | undefined>,
  userId: string
): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  const entries = Object.entries(fields);
  const decrypted = await Promise.all(
    entries.map(async ([key, value]) => {
      if (!value) return [key, value ?? ""] as const;
      const plain = await decryptField(value, userId);
      return [key, plain ?? "🔒 Verschlüsselt"] as const;
    })
  );
  for (const [key, value] of decrypted) {
    result[key] = value;
  }
  return result;
}
