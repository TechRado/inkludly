-- #87: Ein Sitter mit Fuehrungszeugnis-Sichtvermerk laesst sich loeschen
-- (Art. 17 DSGVO).
--
-- Ursache: block_document_delete_after_sighting (20261216000600) sperrt das
-- Loeschen jeder sitter_documents-Zeile mit Sichtvermerk, auch wenn die
-- Zeile ueber ON DELETE CASCADE vom geloeschten sitter_profiles-Profil
-- mitgeht. Damit scheitert der ganze Loeschweg (Edge Function delete-user,
-- auth.users -> profiles -> sitter_profiles, delete-demo-data).
--
-- Neu:
-- 1. Der Dokument-Trigger laesst das Loeschen zu, wenn das Sitter-Profil
--    nicht mehr existiert. Das ist nur beim Loeschen des ganzen Kontos der
--    Fall. Ein einzelnes Dokument mit Vermerk bleibt gesperrt.
-- 2. Neuer Trigger auf fuehrungszeugnis_sightings: kein UPDATE, kein DELETE
--    einzelner Vermerke, auch nicht mit service_role. Erlaubt sind nur
--    - DELETE, wenn das Sitter-Profil nicht mehr existiert (Konto geloescht),
--    - UPDATE, das nur document_id auf NULL setzt, weil das Dokument schon
--      weg ist (ON DELETE SET NULL),
--    - Datenbank-Rollen ohne JWT (is_db_migration_actor), also Migrationen,
--      SQL-Editor und ein spaeterer pg_cron-Job fuer die Loeschfrist (#70).
--
-- Die Eintraege in audit_logs (metadata.sighting = true) bleiben stehen.
-- Sie tragen keinen Namen, nur IDs und Daten. Ihre Frist regelt #70.
-- Idempotent: CREATE OR REPLACE, DROP TRIGGER IF EXISTS. Loescht keine Zeilen.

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

  -- Konto-Loeschung: Das Profil ist schon weg, das Dokument geht per
  -- ON DELETE CASCADE mit. Ein einzelnes Dokument loescht so niemand,
  -- solange das Profil steht.
  IF NOT EXISTS (
    SELECT 1
    FROM public.sitter_profiles sp
    WHERE sp.id = OLD.sitter_profile_id
  ) THEN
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

REVOKE ALL ON FUNCTION public.block_document_delete_after_sighting() FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.protect_fuehrungszeugnis_sighting()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.is_db_migration_actor() THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.sitter_profiles sp
      WHERE sp.id = OLD.sitter_profile_id
    ) THEN
      RETURN OLD;
    END IF;

    RAISE EXCEPTION 'Ein Sichtvermerk darf nicht geloescht werden'
      USING ERRCODE = 'check_violation';
  END IF;

  -- UPDATE: nur ON DELETE SET NULL auf document_id, wenn das Dokument
  -- nicht mehr existiert. Alle anderen Spalten muessen gleich bleiben.
  IF NEW.document_id IS NULL
     AND OLD.document_id IS NOT NULL
     AND (to_jsonb(NEW) - 'document_id') = (to_jsonb(OLD) - 'document_id')
     AND NOT EXISTS (
       SELECT 1
       FROM public.sitter_documents d
       WHERE d.id = OLD.document_id
     )
  THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Ein Sichtvermerk darf nicht geaendert werden'
    USING ERRCODE = 'check_violation';
END;
$$;

REVOKE ALL ON FUNCTION public.protect_fuehrungszeugnis_sighting() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_protect_fuehrungszeugnis_sighting
  ON public.fuehrungszeugnis_sightings;
CREATE TRIGGER trg_protect_fuehrungszeugnis_sighting
  BEFORE UPDATE OR DELETE ON public.fuehrungszeugnis_sightings
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_fuehrungszeugnis_sighting();
