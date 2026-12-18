-- Rückweg für 20261218000200 (#70): Zeitplan und Funktionen entfernen.
-- Bereits gelöschte Vermerke kommen nicht zurück. Das ist gewollt (Löschfrist).
DO $$
BEGIN
  -- EXECUTE, damit die Datei auch ohne pg_cron läuft.
  IF to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE $q$
      SELECT cron.unschedule(jobid) FROM cron.job
      WHERE jobname = 'fuehrungszeugnis-vermerke-loeschfrist-daily'
    $q$;
  END IF;
END $$;

DROP FUNCTION IF EXISTS public.fuehrungszeugnis_vermerke_loeschen();
DROP FUNCTION IF EXISTS public.sitter_letzte_taetigkeit(uuid);
DROP FUNCTION IF EXISTS public.fuehrungszeugnis_loeschfrist_monate();
