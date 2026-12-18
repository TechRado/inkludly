-- Konto selbst löschen (Konkurrenz-Liste F7, Auftrag Alex 18.12.2026).
-- konto_daten_loeschen(user_id) löscht alle Zeilen eines Nutzers, die nicht
-- schon per ON DELETE CASCADE an auth.users hängen. Aufgerufen wird sie nur
-- von der Edge Function delete-own-account mit service_role, danach löscht
-- die Function die Dateien und den Auth-Nutzer.
-- Gespräche, an denen der Nutzer beteiligt war, werden mit allen Nachrichten
-- gelöscht (auch die Nachrichten der Gegenseite in diesem Gespräch).
-- audit_logs bleiben (Rechenschaftspflicht Art. 5 Abs. 2 DSGVO), sie enthalten
-- keine Namen.
-- Robust gegen fehlende Tabellen: jede Tabelle wird nur angefasst, wenn sie
-- und die Spalte existieren.
-- Idempotent. Rückweg: supabase/rollbacks/20261218000500_rollback.sql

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

  -- Sitter-Profil zuerst: hängt per Kaskade an Dokumenten, Zeiten, Vermerken, Buchungen.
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
