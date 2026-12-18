-- Rollback für 20261217001300_kennenlernen_pflicht.sql (#81)
-- Stellt die bookings-Policy aus 20261217000500 wieder her (nur Rolle eltern)
-- und entfernt Funktionen und Tabelle. Achtung: Löscht alle Kennenlernen-Einträge.
-- Vorher sichern, falls es echte Einträge gibt:
--   CREATE TABLE public.kennenlernen_backup_20261217001300 AS TABLE public.kennenlernen;

DROP POLICY IF EXISTS "Parents can create bookings" ON public.bookings;
CREATE POLICY "Parents can create bookings" ON public.bookings FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = parent_id
    AND public.has_role(auth.uid(), 'eltern'::public.app_role)
  );

DROP FUNCTION IF EXISTS public.meine_kennenlernen();
DROP FUNCTION IF EXISTS public.kennenlernen_passt(uuid, boolean);
DROP FUNCTION IF EXISTS public.kennenlernen_antworten(uuid, text, timestamptz);
DROP FUNCTION IF EXISTS public.kennenlernen_anfragen(uuid, timestamptz);
DROP FUNCTION IF EXISTS public.kennenlernen_frei(uuid, uuid);
DROP FUNCTION IF EXISTS public.kennenlernen_seite(uuid, uuid);
DROP TABLE IF EXISTS public.kennenlernen;
