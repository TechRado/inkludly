-- #115: Gespräch nur mit passender Gegenseite.
-- Bisher reichte: Ich bin parent_id oder sitter_user_id. Damit konnte jede
-- angemeldete Person ein Gespräch mit beliebigen Konten anlegen und wurde so
-- "Partner" für Benachrichtigungen.
-- Neu:
--   - sitter_user_id muss ein Sitterprofil haben.
--   - parent_id und sitter_user_id sind verschiedene Konten.
--   - Eltern (auth.uid() = parent_id) dürfen jeden Sitter anschreiben.
--     So läuft es in SitterDetail, BookingRequest und SlotBookingDialog.
--   - Sitter (auth.uid() = sitter_user_id) nur, wenn es schon eine Buchung
--     dieser Eltern bei ihnen gibt. So läuft es in BookingManager und
--     SitterDashboardView.
-- Die Rollen eltern/fachkraft prüft das nicht. Das klärt #119.
-- Ändert keine Daten. Bestehende Gespräche bleiben. Wiederholbar.

CREATE OR REPLACE FUNCTION public.can_create_conversation(_parent_id uuid, _sitter_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND _parent_id IS DISTINCT FROM _sitter_user_id
    AND EXISTS (
      SELECT 1 FROM public.sitter_profiles sp
      JOIN public.profiles p ON p.id = sp.profile_id
      WHERE p.user_id = _sitter_user_id
    )
    AND (
      auth.uid() = _parent_id
      OR (
        auth.uid() = _sitter_user_id
        AND EXISTS (
          SELECT 1 FROM public.bookings b
          JOIN public.sitter_profiles sp ON sp.id = b.sitter_profile_id
          JOIN public.profiles p ON p.id = sp.profile_id
          WHERE b.parent_id = _parent_id AND p.user_id = _sitter_user_id
        )
      )
    );
$$;

REVOKE ALL ON FUNCTION public.can_create_conversation(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_create_conversation(uuid, uuid) TO authenticated;

DROP POLICY IF EXISTS "Users can create conversations" ON public.conversations;
CREATE POLICY "Users can create conversations"
  ON public.conversations FOR INSERT
  TO authenticated
  WITH CHECK (public.can_create_conversation(parent_id, sitter_user_id));
