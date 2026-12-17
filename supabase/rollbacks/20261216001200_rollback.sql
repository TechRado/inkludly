-- Rollback fuer 20261216001200_nachweis_sightings.sql (#77).
-- Im SQL-Editor als postgres ausfuehren, nicht mit einem User-JWT.
-- Danach die Versionszeile 20261216001200 aus
-- supabase_migrations.schema_migrations loeschen.
-- Die Vermerke werden umbenannt, nicht geloescht. Dateien, die schon aus dem
-- Bucket sind, kommen damit nicht zurueck.
-- Vorher die Edge Function purge-fuehrungszeugnis-copies auf den Stand vor
-- #77 zuruecksetzen; die neue Fassung loescht im Modus "retention" nichts,
-- solange sitter_nachweis_sightings fehlt.

DROP VIEW IF EXISTS public.sitter_nachweise_public;
DROP TABLE IF EXISTS public.nachweis_retention_cutover;

DROP TRIGGER IF EXISTS trg_block_document_delete_after_nachweis_sighting
  ON public.sitter_documents;
DROP FUNCTION IF EXISTS public.block_document_delete_after_nachweis_sighting();

DO $$
BEGIN
  IF to_regclass('public.sitter_nachweis_sightings') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS trg_enforce_nachweis_sighting ON public.sitter_nachweis_sightings';
    EXECUTE 'DROP TRIGGER IF EXISTS trg_protect_nachweis_sighting ON public.sitter_nachweis_sightings';
    EXECUTE 'DROP POLICY IF EXISTS "Admins can read nachweis sightings" ON public.sitter_nachweis_sightings';
    EXECUTE 'DROP POLICY IF EXISTS "Sitters can read own nachweis sightings" ON public.sitter_nachweis_sightings';
    EXECUTE 'DROP POLICY IF EXISTS "Admins can insert nachweis sightings" ON public.sitter_nachweis_sightings';
  END IF;
END $$;

DROP FUNCTION IF EXISTS public.enforce_nachweis_sighting();
DROP FUNCTION IF EXISTS public.protect_nachweis_sighting();
DROP FUNCTION IF EXISTS public.nachweis_kind_for_document(text, text, text);

DO $$
BEGIN
  IF to_regclass('public.sitter_nachweis_sightings') IS NOT NULL
     AND to_regclass('public.sitter_nachweis_sightings_backup_20261216001200') IS NULL
  THEN
    ALTER TABLE public.sitter_nachweis_sightings
      RENAME TO sitter_nachweis_sightings_backup_20261216001200;
    REVOKE ALL ON TABLE public.sitter_nachweis_sightings_backup_20261216001200 FROM PUBLIC;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      EXECUTE 'REVOKE ALL ON TABLE public.sitter_nachweis_sightings_backup_20261216001200 FROM anon';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE 'REVOKE ALL ON TABLE public.sitter_nachweis_sightings_backup_20261216001200 FROM authenticated';
    END IF;
  END IF;
END $$;
