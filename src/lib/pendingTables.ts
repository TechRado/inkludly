import { supabase } from "@/integrations/supabase/client";

/**
 * Zugriff auf Tabellen/Views, die erst mit den Migrationen vom 16.12.2026
 * (…000600_fuehrungszeugnis_sighting) in der Datenbank entstehen und deshalb
 * noch nicht in den generierten Typen stehen. Sobald die Migration eingespielt
 * und die Typen neu erzeugt sind, kann wieder direkt `supabase.from(...)`
 * verwendet werden.
 */
type PendingRelation =
  | "sitter_verification_effective"
  | "fuehrungszeugnis_sightings"
  // …001200_nachweis_sightings (#77)
  | "sitter_nachweis_sightings"
  | "sitter_nachweise_public";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const fromPending = (relation: PendingRelation): any => (supabase as any).from(relation);
