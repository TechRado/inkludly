-- Führungszeugnis: Sichtvermerk ohne bestehende sitter_verifications-Zeile.
-- Die Sitter-Freigabe (is_verified / manual_approved) hängt an
-- gültig bis >= heute. service_role und normale Nutzer bleiben gesperrt.
-- Ersetzt nur die Funktion aus 20261216000200. Die gemergte Datei bleibt.
-- Idempotent: CREATE OR REPLACE, DROP POLICY IF EXISTS.
-- Löscht keine Zeilen in sitter_verifications.

CREATE TABLE IF NOT EXISTS public.fuehrungszeugnis_sightings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
  document_id uuid REFERENCES public.sitter_documents(id) ON DELETE SET NULL,
  viewed_at date NOT NULL,
  valid_until date NOT NULL,
  recorded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fuehrungszeugnis_sightings_valid_after_view CHECK (valid_until >= viewed_at)
);

CREATE INDEX IF NOT EXISTS fuehrungszeugnis_sightings_sitter_idx
  ON public.fuehrungszeugnis_sightings (sitter_profile_id, valid_until);

ALTER TABLE public.fuehrungszeugnis_sightings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.fuehrungszeugnis_sightings FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.fuehrungszeugnis_sightings FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.fuehrungszeugnis_sightings FROM authenticated';
    EXECUTE 'GRANT SELECT, INSERT ON TABLE public.fuehrungszeugnis_sightings TO authenticated';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Freigabe-Trigger. search_path beginnt bei pg_catalog.
-- ---------------------------------------------------------------------------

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

  -- Nur ein Admin-JWT, und nur mit einem Fuehrungszeugnis, dessen
  -- gueltig-bis heute oder spaeter liegt. Keine andere Zeile noetig.
  IF auth.uid() IS NOT NULL
     AND public.is_admin(auth.uid())
     AND NEW.verification_status IS DISTINCT FROM 'ai_pre_verified'
     AND EXISTS (
       SELECT 1
       FROM public.fuehrungszeugnis_sightings s
       WHERE s.sitter_profile_id = NEW.id
         AND s.valid_until >= CURRENT_DATE
     )
  THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Verifizierung ist nur mit gueltigem Fuehrungszeugnis moeglich'
    USING ERRCODE = 'check_violation';
END;
$$;

-- sighting policies

DROP POLICY IF EXISTS "Admins can read fuehrungszeugnis sightings"
  ON public.fuehrungszeugnis_sightings;
CREATE POLICY "Admins can read fuehrungszeugnis sightings"
  ON public.fuehrungszeugnis_sightings
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can insert fuehrungszeugnis sightings"
  ON public.fuehrungszeugnis_sightings;
CREATE POLICY "Admins can insert fuehrungszeugnis sightings"
  ON public.fuehrungszeugnis_sightings
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));
