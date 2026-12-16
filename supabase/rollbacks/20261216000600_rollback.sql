-- Rollback fuer 20261216000600_fuehrungszeugnis_sighting.sql.
-- Stellt block_function_profile_verification aus 20261216000200 wieder her.
-- Im SQL-Editor als postgres ausfuehren, nicht mit einem User-JWT.
-- Geloeschte Dateien im Bucket kommen damit nicht zurueck.

CREATE OR REPLACE FUNCTION public.block_function_profile_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  becoming_verified boolean;
BEGIN
  IF public.is_db_migration_actor() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    becoming_verified :=
      coalesce(NEW.is_verified, false)
      OR NEW.verification_status IN ('ai_pre_verified', 'manual_approved');
  ELSE
    becoming_verified :=
      (coalesce(NEW.is_verified, false) AND NEW.is_verified IS DISTINCT FROM OLD.is_verified)
      OR (
        NEW.verification_status IS DISTINCT FROM OLD.verification_status
        AND NEW.verification_status IN ('ai_pre_verified', 'manual_approved')
      );
  END IF;

  IF NOT becoming_verified THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NOT NULL
     AND public.is_admin(auth.uid())
     AND NEW.verification_status IS DISTINCT FROM 'ai_pre_verified'
     AND EXISTS (
       SELECT 1
       FROM public.sitter_verifications v
       WHERE v.sitter_profile_id = NEW.id
         AND v.status = 'admin_confirmed'
     )
  THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Verifizierung ist nur nach Admin-Bestaetigung moeglich'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP POLICY IF EXISTS "Admins can delete sitter documents" ON storage.objects;

DROP TRIGGER IF EXISTS trg_normalize_fuehrungszeugnis_document_type
  ON public.sitter_documents;
DROP FUNCTION IF EXISTS public.normalize_fuehrungszeugnis_document_type();
DROP TABLE IF EXISTS public.certificate_review_attempts;

DROP TRIGGER IF EXISTS trg_purge_fuehrungszeugnis_copy_on_sighting
  ON public.fuehrungszeugnis_sightings;
DROP FUNCTION IF EXISTS public.purge_fuehrungszeugnis_copy_on_sighting();
DROP FUNCTION IF EXISTS public.purge_unprocessed_fuehrungszeugnis_copies();
DROP FUNCTION IF EXISTS public.fuehrungszeugnis_unprocessed_retention_days();

ALTER TABLE public.sitter_documents DROP COLUMN IF EXISTS copy_purged_at;

DROP POLICY IF EXISTS "Admins can read fuehrungszeugnis sightings"
  ON public.fuehrungszeugnis_sightings;
DROP POLICY IF EXISTS "Admins can insert fuehrungszeugnis sightings"
  ON public.fuehrungszeugnis_sightings;

DO $$
BEGIN
  IF to_regclass('public.fuehrungszeugnis_sightings') IS NOT NULL
     AND to_regclass('public.fuehrungszeugnis_sightings_backup_20261216000600') IS NULL
  THEN
    ALTER TABLE public.fuehrungszeugnis_sightings
      RENAME TO fuehrungszeugnis_sightings_backup_20261216000600;
  END IF;
END $$;
