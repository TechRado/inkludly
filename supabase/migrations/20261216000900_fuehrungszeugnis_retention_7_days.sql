-- #41, Weg B (Entscheidung Alex 16.12.2026):
-- Nicht eingesehene Führungszeugnis-Kopien werden 7 Tage nach dem Upload
-- gelöscht (bisher 30). Nach 3 Tagen ohne Sichtvermerk bekommen die Admins
-- eine Erinnerung. Gelöscht wird weiter nur in der Edge Function
-- purge-fuehrungszeugnis-copies über die Storage-API, nie hier in SQL.
--
-- Versionsplatz 20261216000900: 0500 (#26) und 0800 (#28) sind offene PRs.
-- Ändert keine gemergte Migration. Löscht keine Zeilen und keine Dateien.
-- Idempotent: zweimal ausführen schadet nicht.
--
-- Zeitplan: täglich 03:15 UTC über pg_cron + pg_net, nur wenn beide
-- Extensions auf dem Server verfügbar sind. Sonst bricht die Datei NICHT ab,
-- sondern meldet einen NOTICE; dann gilt der Schritt in
-- docs/deploy/GO-LIVE-ALEX.md (Teil 3).
--
-- Kein Geheimnis in dieser Datei. Das Zeitplan-Geheimnis erzeugt die
-- Datenbank selbst zufällig und legt es im Vault ab. Niemand muss es sehen
-- oder abtippen. Die Edge Function prüft es per RPC
-- fuehrungszeugnis_purge_cron_secret_ok (nur service_role).
-- Der Bearer-Token im Zeitplan ist der öffentliche Publishable-Key aus .env;
-- er gibt keine Rechte, er braucht nur das Gateway (verify_jwt).
--
-- Rückweg: supabase/rollbacks/20261216000900_rollback.sql
-- Einspiel-Notiz: docs/deploy/20261216000900.md

-- 1. Frist 7 Tage (Dokumentation für SQL, die Function nutzt ihre Konstante)
CREATE OR REPLACE FUNCTION public.fuehrungszeugnis_unprocessed_retention_days()
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
  SELECT 7;
$$;

REVOKE ALL ON FUNCTION public.fuehrungszeugnis_unprocessed_retention_days() FROM PUBLIC;

-- 2. Erinnerung nur einmal je Dokument
ALTER TABLE public.sitter_documents
  ADD COLUMN IF NOT EXISTS sighting_reminder_sent_at timestamptz;

-- 3. Zeitplan-Geheimnis im Vault, zufällig erzeugt
DO $$
BEGIN
  IF to_regclass('vault.decrypted_secrets') IS NULL THEN
    RAISE NOTICE 'vault fehlt: Zeitplan-Geheimnis nicht angelegt. Schritt in GO-LIVE-ALEX.md Teil 3 nutzen.';
    RETURN;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets WHERE name = 'purge_fuehrungszeugnis_cron_secret'
  ) THEN
    PERFORM vault.create_secret(
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      'purge_fuehrungszeugnis_cron_secret',
      'Zeitplan purge-fuehrungszeugnis-copies (#41). Nicht weitergeben.'
    );
  END IF;
END $$;

-- 4. Prüfung des Geheimnisses für die Edge Function. Gibt nur true/false
--    zurück, nie den Wert. plpgsql: kein Fehler beim Anlegen, wenn der
--    Vault fehlt; dann ist das Ergebnis immer false.
CREATE OR REPLACE FUNCTION public.fuehrungszeugnis_purge_cron_secret_ok(_candidate text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  expected text;
BEGIN
  IF _candidate IS NULL OR length(_candidate) < 32 THEN
    RETURN false;
  END IF;
  IF to_regclass('vault.decrypted_secrets') IS NULL THEN
    RETURN false;
  END IF;
  EXECUTE 'SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = $1 LIMIT 1'
    INTO expected
    USING 'purge_fuehrungszeugnis_cron_secret';
  IF expected IS NULL THEN
    RETURN false;
  END IF;
  RETURN expected = _candidate;
END;
$$;

REVOKE ALL ON FUNCTION public.fuehrungszeugnis_purge_cron_secret_ok(text) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.fuehrungszeugnis_purge_cron_secret_ok(text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.fuehrungszeugnis_purge_cron_secret_ok(text) FROM authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.fuehrungszeugnis_purge_cron_secret_ok(text) TO service_role';
  END IF;
END $$;

-- 5. Täglicher Zeitplan 03:15 UTC. Nur wenn pg_cron und pg_net verfügbar sind.
--    Ohne Geheimnis im Vault sendet der Job nichts (WHERE EXISTS).
DO $outer$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron')
     OR NOT EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_net') THEN
    RAISE NOTICE 'pg_cron oder pg_net nicht verfügbar: kein Zeitplan angelegt. Schritt in GO-LIVE-ALEX.md Teil 3 nutzen.';
    RETURN;
  END IF;

  CREATE EXTENSION IF NOT EXISTS pg_cron;
  CREATE EXTENSION IF NOT EXISTS pg_net;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'purge-fuehrungszeugnis-copies-daily') THEN
    PERFORM cron.unschedule('purge-fuehrungszeugnis-copies-daily');
  END IF;

  PERFORM cron.schedule(
    'purge-fuehrungszeugnis-copies-daily',
    '15 3 * * *',
    $job$
    SELECT net.http_post(
      url := 'https://luqwzcyhaevpvvxjggpf.supabase.co/functions/v1/purge-fuehrungszeugnis-copies',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx1cXd6Y3loYWV2cHZ2eGpnZ3BmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUyMzAzMzUsImV4cCI6MjA5MDgwNjMzNX0.i782HG9AHLsPFZbI6hHgiPs3_SLUOMoMxma7FMUXgxM',
        'x-purge-cron-secret', s.decrypted_secret
      ),
      body := '{"mode":"retention"}'::jsonb,
      timeout_milliseconds := 30000
    )
    FROM vault.decrypted_secrets s
    WHERE s.name = 'purge_fuehrungszeugnis_cron_secret';
    $job$
  );
END
$outer$;
