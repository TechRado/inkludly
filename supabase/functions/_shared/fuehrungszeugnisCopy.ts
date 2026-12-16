/**
 * Kopien von Nachweisen (Führungszeugnis, Ausweis, Praxis, Ausbildung) nur
 * über die Storage-API löschen.
 * copy_purged_at setzt der Aufrufer erst nach einem erfolgreichen remove.
 */
import { filePathBelongsToUser } from "./certificateVerification.ts";
import { nachweisKindForDocument } from "./nachweise.ts";

export const UNPROCESSED_COPY_RETENTION_DAYS = 30;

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
  return ageMs >= UNPROCESSED_COPY_RETENTION_DAYS * 24 * 60 * 60 * 1000;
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
