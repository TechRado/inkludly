-- #70: Sichtvermerke zum Führungszeugnis nach § 72a Abs. 5 SGB VIII löschen.
-- Gesetz: "spätestens sechs Monate nach der letztmaligen Ausübung einer solchen
-- Tätigkeit" (gesetze-im-internet.de/sgb_8/__72a.html, geprüft 18.12.2026).
--
-- Letzte Tätigkeit (Entscheidung Alex 18.12.2026): das spätere Datum aus
--   - letzter abgeschlossener Buchung (status 'completed', Zeitpunkt updated_at,
--     eine eigene Spalte für "abgeschlossen am" gibt es nicht) und
--   - letztem Login (auth.users.last_sign_in_at).
-- Ohne Buchung und ohne Login zählt das Datum der Einsicht. Ein Vermerk bleibt
-- also mindestens 6 Monate ab Einsicht stehen.
--
-- Gelöscht wird täglich um 03:45 UTC per pg_cron, direkt in SQL, ohne Edge
-- Function. Der Job läuft als postgres ohne JWT, deshalb lässt der Schutz-
-- Trigger (protect_fuehrungszeugnis_sighting, is_db_migration_actor) das zu.
-- Ohne pg_cron bricht die Datei nicht ab, sondern meldet einen NOTICE.
--
-- Mitgelöscht werden:
--   - audit_logs-Einträge zu Führungszeugnis-Vermerken (metadata.sighting und
--     metadata.valid_until gesetzt), die älter als 6 Monate sind und zu keinem
--     bestehenden Vermerk mehr gehören, auch nach Löschung des Kontos.
--   - Zeilen der Sicherungstabelle aus dem Rückweg 0600, falls es sie gibt,
--     nach derselben Regel.
-- Nachweis-Vermerke (Ausweis, Praxis, Ausbildung) sind nicht Teil von #70.
--
-- Ändert keine gemergte Migration. Löscht beim Einspielen selbst nichts.
-- Idempotent. Rückweg: supabase/rollbacks/20261218000200_rollback.sql

CREATE OR REPLACE FUNCTION public.fuehrungszeugnis_loeschfrist_monate()
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
  SELECT 6;
$$;

REVOKE ALL ON FUNCTION public.fuehrungszeugnis_loeschfrist_monate() FROM PUBLIC;

-- Letzte Tätigkeit eines Sitter-Profils. NULL, wenn weder Buchung noch Login.
CREATE OR REPLACE FUNCTION public.sitter_letzte_taetigkeit(_sitter_profile_id uuid)
RETURNS timestamptz
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT nullif(
    greatest(
      coalesce((
        SELECT max(b.updated_at)
        FROM public.bookings b
        WHERE b.sitter_profile_id = _sitter_profile_id
          AND b.status = 'completed'
      ), '-infinity'::timestamptz),
      coalesce((
        SELECT u.last_sign_in_at
        FROM public.sitter_profiles sp
        JOIN public.profiles p ON p.id = sp.profile_id
        JOIN auth.users u ON u.id = p.user_id
        WHERE sp.id = _sitter_profile_id
      ), '-infinity'::timestamptz)
    ),
    '-infinity'::timestamptz
  );
$$;

REVOKE ALL ON FUNCTION public.sitter_letzte_taetigkeit(uuid) FROM PUBLIC;

-- Löschlauf. Gibt nur Anzahlen zurück, keine Personendaten.
CREATE OR REPLACE FUNCTION public.fuehrungszeugnis_vermerke_loeschen()
RETURNS TABLE (vermerke integer, protokoll integer, sicherung integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  grenze timestamptz := now() - make_interval(months => public.fuehrungszeugnis_loeschfrist_monate());
  n_vermerke integer := 0;
  n_protokoll integer := 0;
  n_sicherung integer := 0;
BEGIN
  DELETE FROM public.fuehrungszeugnis_sightings s
  WHERE greatest(
          s.viewed_at::timestamptz,
          coalesce(public.sitter_letzte_taetigkeit(s.sitter_profile_id), '-infinity'::timestamptz)
        ) < grenze;
  GET DIAGNOSTICS n_vermerke = ROW_COUNT;

  DELETE FROM public.audit_logs a
  WHERE (a.metadata ->> 'sighting') = 'true'
    AND a.metadata ? 'valid_until'
    AND a.timestamp < grenze
    AND NOT EXISTS (
      SELECT 1
      FROM public.fuehrungszeugnis_sightings s
      WHERE s.sitter_profile_id::text = a.metadata ->> 'sitter_profile_id'
        AND s.viewed_at::text = a.metadata ->> 'viewed_at'
    );
  GET DIAGNOSTICS n_protokoll = ROW_COUNT;

  IF to_regclass('public.fuehrungszeugnis_sightings_backup_20261216000600') IS NOT NULL THEN
    EXECUTE $sql$
      DELETE FROM public.fuehrungszeugnis_sightings_backup_20261216000600 b
      WHERE greatest(
              b.viewed_at::timestamptz,
              coalesce(public.sitter_letzte_taetigkeit(b.sitter_profile_id), '-infinity'::timestamptz)
            ) < $1
    $sql$ USING grenze;
    GET DIAGNOSTICS n_sicherung = ROW_COUNT;
  END IF;

  RETURN QUERY SELECT n_vermerke, n_protokoll, n_sicherung;
END;
$$;

REVOKE ALL ON FUNCTION public.fuehrungszeugnis_vermerke_loeschen() FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.fuehrungszeugnis_loeschfrist_monate() FROM anon';
    EXECUTE 'REVOKE ALL ON FUNCTION public.sitter_letzte_taetigkeit(uuid) FROM anon';
    EXECUTE 'REVOKE ALL ON FUNCTION public.fuehrungszeugnis_vermerke_loeschen() FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.fuehrungszeugnis_loeschfrist_monate() FROM authenticated';
    EXECUTE 'REVOKE ALL ON FUNCTION public.sitter_letzte_taetigkeit(uuid) FROM authenticated';
    EXECUTE 'REVOKE ALL ON FUNCTION public.fuehrungszeugnis_vermerke_loeschen() FROM authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.sitter_letzte_taetigkeit(uuid) FROM service_role';
    EXECUTE 'REVOKE ALL ON FUNCTION public.fuehrungszeugnis_vermerke_loeschen() FROM service_role';
  END IF;
END $$;

-- Täglicher Zeitplan 03:45 UTC, nur wenn pg_cron verfügbar ist.
DO $outer$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    RAISE NOTICE 'pg_cron nicht verfügbar: kein Zeitplan für die Löschfrist angelegt. Siehe docs/deploy/20261218000200.md.';
    RETURN;
  END IF;

  CREATE EXTENSION IF NOT EXISTS pg_cron;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'fuehrungszeugnis-vermerke-loeschfrist-daily') THEN
    PERFORM cron.unschedule('fuehrungszeugnis-vermerke-loeschfrist-daily');
  END IF;

  PERFORM cron.schedule(
    'fuehrungszeugnis-vermerke-loeschfrist-daily',
    '45 3 * * *',
    'SELECT public.fuehrungszeugnis_vermerke_loeschen();'
  );
END
$outer$;
