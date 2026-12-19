-- Rückweg für 20261219000100: stellt konto_daten_loeschen wieder auf den Stand von 0500.
-- Danach fehlen wieder sitter_profiles_private und die anderen Nachzüge.
-- Schon gelöschte Konten kommen nicht zurück.
-- Vorher die Edge Function delete-own-account entfernen oder zurücksetzen,
-- falls sie schon live ist.

CREATE OR REPLACE FUNCTION public.konto_daten_loeschen(_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  ziel record;
  n integer;
  ergebnis jsonb := '{}'::jsonb;
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'user_id fehlt' USING ERRCODE = 'check_violation';
  END IF;
  IF public.is_admin(_user_id) THEN
    RAISE EXCEPTION 'Admin-Konten werden nicht selbst gelöscht' USING ERRCODE = 'insufficient_privilege';
  END IF;

  DELETE FROM public.sitter_profiles sp
  USING public.profiles p
  WHERE sp.profile_id = p.id AND p.user_id = _user_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  ergebnis := ergebnis || jsonb_build_object('sitter_profiles', n);

  FOR ziel IN
    SELECT * FROM (VALUES
      ('conversations', 'parent_id'),
      ('conversations', 'sitter_user_id'),
      ('bookings', 'parent_id'),
      ('reviews', 'parent_id'),
      ('favorites', 'parent_id'),
      ('children', 'parent_id'),
      ('manual_trackings', 'parent_id'),
      ('billing_cancellations', 'parent_id'),
      ('billing_history', 'parent_id'),
      ('feedback', 'user_id'),
      ('notifications', 'user_id'),
      ('health_data_consents', 'user_id'),
      ('confirmation_logs', 'user_id'),
      ('certificate_review_attempts', 'user_id'),
      ('beta_invite_redemptions', 'user_id'),
      ('profiles_private', 'user_id'),
      ('sitter_profile_views', 'viewer_user_id'),
      ('kennenlernen', 'parent_id')
    ) AS t(tabelle, spalte)
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns c
      WHERE c.table_schema = 'public' AND c.table_name = ziel.tabelle AND c.column_name = ziel.spalte
    ) THEN
      EXECUTE format('DELETE FROM public.%I WHERE %I = $1', ziel.tabelle, ziel.spalte) USING _user_id;
      GET DIAGNOSTICS n = ROW_COUNT;
      ergebnis := ergebnis || jsonb_build_object(ziel.tabelle || '.' || ziel.spalte, n);
    END IF;
  END LOOP;

  RETURN ergebnis;
END;
$$;

REVOKE ALL ON FUNCTION public.konto_daten_loeschen(uuid) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.konto_daten_loeschen(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.konto_daten_loeschen(uuid) FROM authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.konto_daten_loeschen(uuid) TO service_role';
  END IF;
END $$;
