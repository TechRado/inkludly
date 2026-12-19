-- Nachzug zu 20261218000500: konto_daten_loeschen ließ Zeilen mit
-- personenbezogenen Daten stehen, weil die Tabellen kein ON DELETE CASCADE haben.
-- 0500 ist gemergt und wird nicht geändert. Diese Datei ersetzt nur die Funktion.
--
-- Neu gelöscht, jeweils nur wenn Tabelle und Spalte da sind:
--   sitter_profiles_private.user_id und .sitter_profile_id
--     (Steuer-ID, Adresse, Geburtsdatum, Telefon, E-Mail; kein FK)
--   sitter_profile_views.sitter_profile_id
--     (Aufrufe des eigenen Sitter-Profils; kein FK. viewer_user_id stand schon in 0500)
--   billing_cancellations.sitter_profile_id (kein FK)
--   billing_submissions.sitter_profile_id (kein FK auf sitter_profiles)
--
-- reports bleibt: ON DELETE SET NULL, Freitext kann Angaben zu Kindern enthalten.
-- Ob die Zeile mitgelöscht wird, ist nicht in dieser Datei entschieden.
-- audit_logs bleiben, wie in 0500.
--
-- Idempotent. Rückweg: supabase/rollbacks/20261219000100_rollback.sql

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
  sitter_ids uuid[];
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'user_id fehlt' USING ERRCODE = 'check_violation';
  END IF;
  IF public.is_admin(_user_id) THEN
    RAISE EXCEPTION 'Admin-Konten werden nicht selbst gelöscht' USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT coalesce(array_agg(sp.id), ARRAY[]::uuid[])
    INTO sitter_ids
  FROM public.sitter_profiles sp
  JOIN public.profiles p ON p.id = sp.profile_id
  WHERE p.user_id = _user_id;

  -- Private Sitter-Zeilen vor dem Sitter-Profil: kein CASCADE, sonst bleiben sie liegen.
  IF to_regclass('public.sitter_profiles_private') IS NOT NULL THEN
    DELETE FROM public.sitter_profiles_private
    WHERE user_id = _user_id
       OR sitter_profile_id = ANY (sitter_ids);
    GET DIAGNOSTICS n = ROW_COUNT;
    ergebnis := ergebnis || jsonb_build_object('sitter_profiles_private', n);
  END IF;

  IF to_regclass('public.sitter_profile_views') IS NOT NULL THEN
    DELETE FROM public.sitter_profile_views
    WHERE sitter_profile_id = ANY (sitter_ids);
    GET DIAGNOSTICS n = ROW_COUNT;
    ergebnis := ergebnis || jsonb_build_object('sitter_profile_views.sitter_profile_id', n);
  END IF;

  IF to_regclass('public.billing_cancellations') IS NOT NULL THEN
    DELETE FROM public.billing_cancellations
    WHERE sitter_profile_id = ANY (sitter_ids);
    GET DIAGNOSTICS n = ROW_COUNT;
    ergebnis := ergebnis || jsonb_build_object('billing_cancellations.sitter_profile_id', n);
  END IF;

  IF to_regclass('public.billing_submissions') IS NOT NULL THEN
    DELETE FROM public.billing_submissions
    WHERE sitter_profile_id = ANY (sitter_ids);
    GET DIAGNOSTICS n = ROW_COUNT;
    ergebnis := ergebnis || jsonb_build_object('billing_submissions.sitter_profile_id', n);
  END IF;

  -- Sitter-Profil: hängt per Kaskade an Dokumenten, Zeiten, Vermerken, Buchungen.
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
      ('sitter_profiles_private', 'user_id'),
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
