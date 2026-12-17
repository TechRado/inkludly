/**
 * Kopien von Nachweisen (Führungszeugnis, Ausweis, Praxis, Ausbildung) nur
 * über die Storage-API löschen.
 * copy_purged_at setzt der Aufrufer erst nach einem erfolgreichen remove.
 */
import { filePathBelongsToUser } from "./certificateVerification.ts";
import { nachweisKindForDocument } from "./nachweise.ts";

/** Nicht eingesehene Kopien: Löschung 7 Tage nach Upload (Entscheidung 16.12., Weg B, #41). */
export const UNPROCESSED_COPY_RETENTION_DAYS = 7;

/** Erinnerung an die Admins, wenn nach 3 Tagen noch kein Sichtvermerk da ist. */
export const SIGHTING_REMINDER_AFTER_DAYS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

export function copyMayBePurged(input: {
  documentType: string | null | undefined;
  educationLabel?: string | null;
  filePath: string | null | undefined;
  ownerUserId: string | null | undefined;
}): { ok: true } | { ok: false; error: "not_nachweis" | "owner_mismatch" } {
  if (!nachweisKindForDocument(input.documentType, input.educationLabel, input.filePath)) {
    return { ok: false, error: "not_nachweis" };
  }
  if (!filePathBelongsToUser(input.filePath, input.ownerUserId)) {
    return { ok: false, error: "owner_mismatch" };
  }
  return { ok: true };
}

export function unprocessedCopyIsDue(input: {
  isFuehrungszeugnis: boolean;
  createdAt: Date;
  now: Date;
  sighted: boolean;
  alreadyPurged: boolean;
}): boolean {
  if (!input.isFuehrungszeugnis || input.sighted || input.alreadyPurged) return false;
  const ageMs = input.now.getTime() - input.createdAt.getTime();
  return ageMs >= UNPROCESSED_COPY_RETENTION_DAYS * DAY_MS;
}

/**
 * Erinnerung fällig: Führungszeugnis, kein Sichtvermerk, noch nicht gelöscht,
 * noch keine Erinnerung verschickt, älter als 3 Tage und noch nicht fällig
 * für die Löschung.
 */
export function sightingReminderIsDue(input: {
  isFuehrungszeugnis: boolean;
  createdAt: Date;
  now: Date;
  sighted: boolean;
  alreadyPurged: boolean;
  reminderSentAt: Date | null;
}): boolean {
  if (!input.isFuehrungszeugnis || input.sighted || input.alreadyPurged) return false;
  if (input.reminderSentAt) return false;
  const ageMs = input.now.getTime() - input.createdAt.getTime();
  return ageMs >= SIGHTING_REMINDER_AFTER_DAYS * DAY_MS && ageMs < UNPROCESSED_COPY_RETENTION_DAYS * DAY_MS;
}

/**
 * Text der Erinnerung. Enthält nur eine Anzahl: keinen Namen, keine
 * Dokument-ID, keinen Inhalt des Zeugnisses und keine Gesundheitsdaten.
 */
export function sightingReminderNotification(count: number): {
  title: string;
  body: string;
  link: string;
} {
  const n = Math.max(1, Math.floor(count));
  const subject = n === 1
    ? "1 Führungszeugnis wartet"
    : `${n} Führungszeugnisse warten`;
  return {
    title: "Führungszeugnis wartet auf Einsicht",
    body: `${subject} seit mindestens ${SIGHTING_REMINDER_AFTER_DAYS} Tagen auf Einsicht. Nicht eingesehene Dateien werden ${UNPROCESSED_COPY_RETENTION_DAYS} Tage nach dem Hochladen automatisch gelöscht.`,
    link: "/admin",
  };
}

/**
 * Zeitplan-Aufruf erlaubt? Entweder mit dem Service-Role-Key oder mit dem
 * Zeitplan-Geheimnis aus dem Vault (Prüfung per RPC, siehe Migration
 * 20261216000900). Der Vergleich mit dem Service-Role-Key läuft in
 * konstanter Zeit.
 */
export async function retentionCallAllowed(input: {
  authHeader: string;
  serviceRoleKey: string;
  cronSecretHeader: string | null;
  cronSecretMatches: (candidate: string) => Promise<boolean>;
}): Promise<boolean> {
  if (constantTimeEqual(input.authHeader, `Bearer ${input.serviceRoleKey}`)) return true;
  const candidate = input.cronSecretHeader?.trim() ?? "";
  if (candidate.length < 32) return false;
  try {
    return (await input.cronSecretMatches(candidate)) === true;
  } catch {
    return false;
  }
}

export function constantTimeEqual(a: string, b: string): boolean {
  const length = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < length; i += 1) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export type StorageRemoveClient = {
  remove: (paths: string[]) => Promise<{ error: { message: string } | null }>;
};

export async function removeFuehrungszeugnisCopy(
  bucket: StorageRemoveClient,
  filePath: string | null | undefined,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!filePath || !filePath.trim()) {
    return { ok: false, error: "no_file" };
  }
  const { error } = await bucket.remove([filePath]);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export function copyPurgedAtAfterRemove(
  result: { ok: true } | { ok: false; error: string },
): { setCopyPurgedAt: true } | { setCopyPurgedAt: false; error: string } {
  if (result.ok === false) return { setCopyPurgedAt: false, error: result.error };
  return { setCopyPurgedAt: true };
}

export async function purgeDocumentCopy(input: {
  bucket: StorageRemoveClient;
  filePath: string | null | undefined;
  markPurged: () => Promise<{ error: { message: string } | null }>;
}): Promise<{ fileDeleted: true } | { fileDeleted: false; error: string }> {
  const removed = await removeFuehrungszeugnisCopy(input.bucket, input.filePath);
  const decision = copyPurgedAtAfterRemove(removed);
  if (decision.setCopyPurgedAt === false) {
    return { fileDeleted: false, error: decision.error };
  }
  const marked = await input.markPurged();
  if (marked.error) {
    return { fileDeleted: false, error: marked.error.message };
  }
  return { fileDeleted: true };
}

/**
 * Der Sichtvermerk wird zuerst geschrieben. Schlägt das Löschen fehl,
 * bleibt der Vermerk stehen und der Fehler geht an die Oberfläche.
 */
export async function saveSightingThenRemoveCopy(input: {
  save: () => Promise<{ ok: true } | { ok: false; error: string }>;
  removeCopy: () => Promise<{ ok: true } | { ok: false; error: string }>;
}): Promise<{
  saved: boolean;
  fileDeleted: boolean;
  saveError: string | null;
  deleteError: string | null;
}> {
  const saved = await input.save();
  if (saved.ok === false) {
    return { saved: false, fileDeleted: false, saveError: saved.error, deleteError: null };
  }
  const removed = await input.removeCopy();
  if (removed.ok === false) {
    return { saved: true, fileDeleted: false, saveError: null, deleteError: removed.error };
  }
  return { saved: true, fileDeleted: true, saveError: null, deleteError: null };
}
