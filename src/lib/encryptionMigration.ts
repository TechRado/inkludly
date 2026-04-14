/**
 * Lazy encryption migration for existing unencrypted child data.
 * Runs client-side per logged-in parent, since keys are user-specific.
 * Checks each field for the "enc:" prefix and encrypts if missing.
 */
import { supabase } from "@/integrations/supabase/client";
import { encryptField, isEncrypted } from "@/lib/encryption";

export async function migrateChildEncryption(userId: string): Promise<number> {
  const { data: children, error } = await supabase
    .from("children")
    .select("id, health_insurance, insurance_number, notes")
    .eq("parent_id", userId);

  if (error || !children) return 0;

  let migrated = 0;

  for (const child of children) {
    const updates: Partial<{ health_insurance: string; insurance_number: string; notes: string }> = {};

    if (child.health_insurance && !isEncrypted(child.health_insurance)) {
      updates.health_insurance = await encryptField(child.health_insurance, userId);
    }
    if (child.insurance_number && !isEncrypted(child.insurance_number)) {
      updates.insurance_number = await encryptField(child.insurance_number, userId);
    }
    if (child.notes && !isEncrypted(child.notes)) {
      updates.notes = await encryptField(child.notes, userId);
    }

    if (Object.keys(updates).length > 0) {
      await supabase.from("children").update(updates).eq("id", child.id).eq("parent_id", userId);
      migrated++;
    }
  }

  return migrated;
}
