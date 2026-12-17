-- Datei 08b. Kontrolle nach Datei 08. Liest nur, ändert nichts.
-- Erwartet: jede Zeile in der Spalte ok = true.
-- Ausnahme: zeitplan darf false sein, wenn Datei 08 "pg_cron oder pg_net
-- nicht verfügbar" gemeldet hat. Dann gilt GO-LIVE-ALEX.md Teil 3, Schritt 1b.

SELECT 'frist_fuehrungszeugnis_7_tage' AS pruefung,
       (to_regprocedure('public.fuehrungszeugnis_unprocessed_retention_days()') IS NOT NULL
        AND public.fuehrungszeugnis_unprocessed_retention_days() = 7) AS ok
UNION ALL
SELECT 'spalte_erinnerung',
       EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'sitter_documents'
                 AND column_name = 'sighting_reminder_sent_at')
UNION ALL
SELECT 'zeitplan',
       to_regclass('cron.job') IS NOT NULL
       AND EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'purge-fuehrungszeugnis-copies-daily')
UNION ALL
SELECT 'radius_max_50',
       EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sitter_profiles_max_radius_km_range')
       AND NOT EXISTS (SELECT 1 FROM public.sitter_profiles WHERE max_radius_km > 50 OR max_radius_km < 1)
UNION ALL
SELECT 'faehigkeiten_kann_ich',
       EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'sitter_special_skills'
                 AND column_name = 'can_do')
UNION ALL
SELECT 'suche_mit_faehigkeiten',
       to_regprocedure('public.get_matching_sitters(text, text[], text, text[], boolean, boolean, text[])') IS NOT NULL
       AND to_regprocedure('public.get_matching_sitters(text, text[], text, text[], boolean, boolean)') IS NULL
UNION ALL
SELECT 'nachweis_vermerke',
       to_regclass('public.sitter_nachweis_sightings') IS NOT NULL
       AND to_regclass('public.sitter_nachweise_public') IS NOT NULL
UNION ALL
SELECT 'nachweis_stichtag',
       to_regclass('public.nachweis_retention_cutover') IS NOT NULL
       AND (SELECT count(*) FROM public.nachweis_retention_cutover) = 1
UNION ALL
SELECT 'loeschen_mit_vermerk',
       EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_protect_fuehrungszeugnis_sighting')
UNION ALL
SELECT 'haken_funktion',
       to_regprocedure('public.sitter_nachweis_haken(uuid[])') IS NOT NULL;
