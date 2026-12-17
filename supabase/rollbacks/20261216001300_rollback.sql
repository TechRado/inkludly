-- Rollback fuer 20261216001300_sitter_delete_with_sighting.sql.
-- Entfernt den Schutz-Trigger auf fuehrungszeugnis_sightings und stellt
-- block_document_delete_after_sighting aus 20261216000600 wieder her.
-- Danach scheitert das Loeschen eines Sitters mit Sichtvermerk wieder (#87).
-- Bereits geloeschte Konten und Vermerke kommen nicht zurueck.
-- Vor dem Rueckweg von 20261216000600 ausfuehren.
-- Im SQL-Editor als postgres ausfuehren, nicht mit einem User-JWT.
-- Danach: DELETE FROM supabase_migrations.schema_migrations WHERE version = '20261216001300';

DROP TRIGGER IF EXISTS trg_protect_fuehrungszeugnis_sighting
  ON public.fuehrungszeugnis_sightings;
DROP FUNCTION IF EXISTS public.protect_fuehrungszeugnis_sighting();

CREATE OR REPLACE FUNCTION public.block_document_delete_after_sighting()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.is_db_migration_actor() THEN
    RETURN OLD;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.fuehrungszeugnis_sightings s
    WHERE s.document_id = OLD.id
  ) THEN
    RAISE EXCEPTION 'Ein Dokument mit Sichtvermerk darf nicht geloescht werden'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN OLD;
END;
$$;
