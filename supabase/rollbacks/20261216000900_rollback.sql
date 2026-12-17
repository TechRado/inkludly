-- Rückweg zu 20261216000900 (#41). Nur auf Ansage der Qualitätskontrolle,
-- im SQL-Editor als postgres. Dateien, die schon gelöscht sind, kommen nicht
-- zurück. Danach die Versionszeile 20261216000900 aus
-- supabase_migrations.schema_migrations löschen.

DO $$
BEGIN
  IF to_regclass('cron.job') IS NOT NULL
     AND EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'purge-fuehrungszeugnis-copies-daily') THEN
    PERFORM cron.unschedule('purge-fuehrungszeugnis-copies-daily');
  END IF;
END $$;

DROP FUNCTION IF EXISTS public.fuehrungszeugnis_purge_cron_secret_ok(text);

DO $$
BEGIN
  IF to_regclass('vault.secrets') IS NOT NULL THEN
    EXECUTE 'DELETE FROM vault.secrets WHERE name = $1' USING 'purge_fuehrungszeugnis_cron_secret';
  END IF;
END $$;

ALTER TABLE public.sitter_documents DROP COLUMN IF EXISTS sighting_reminder_sent_at;

CREATE OR REPLACE FUNCTION public.fuehrungszeugnis_unprocessed_retention_days()
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
  SELECT 30;
$$;

REVOKE ALL ON FUNCTION public.fuehrungszeugnis_unprocessed_retention_days() FROM PUBLIC;
