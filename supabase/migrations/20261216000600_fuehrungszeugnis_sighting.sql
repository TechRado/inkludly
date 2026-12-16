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

-- ---------------------------------------------------------------------------
-- Art. 10: Die Datei wird nicht in SQL geloescht. DELETE auf
-- storage.objects entfernt das Objekt im Bucket nicht zuverlaessig.
-- Die Edge Function purge-fuehrungszeugnis-copies ruft storage.remove auf
-- und setzt copy_purged_at erst danach. 30 Tage stehen in
-- fuehrungszeugnis_unprocessed_retention_days(); der Zeitplan haengt
-- nicht an /admin.
-- Alte KI-Auszuege in sitter_verifications bleiben stehen.
-- ---------------------------------------------------------------------------

ALTER TABLE public.sitter_documents
  ADD COLUMN IF NOT EXISTS copy_purged_at timestamptz;

CREATE OR REPLACE FUNCTION public.fuehrungszeugnis_unprocessed_retention_days()
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
  SELECT 30;
$$;

DROP TRIGGER IF EXISTS trg_purge_fuehrungszeugnis_copy_on_sighting
  ON public.fuehrungszeugnis_sightings;
DROP FUNCTION IF EXISTS public.purge_fuehrungszeugnis_copy_on_sighting();
DROP FUNCTION IF EXISTS public.purge_unprocessed_fuehrungszeugnis_copies();
DROP POLICY IF EXISTS "Admins can delete sitter documents" ON storage.objects;

REVOKE ALL ON FUNCTION public.fuehrungszeugnis_unprocessed_retention_days() FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- Dokumenttyp aus der gespeicherten Zeile. Ein Fuehrungszeugnis, das der
-- Client als qualification schickt, bleibt fuehrungszeugnis, sobald Label
-- oder Dateiname das sagt. Der Funktionsaufruf liest den Typ nicht aus
-- dem Request-Body.
-- Rate-Limit: 10 Aufrufe pro Nutzer und Stunde, nur service_role schreibt.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.normalize_fuehrungszeugnis_document_type()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  blob text;
BEGIN
  blob := lower(
    coalesce(NEW.document_type, '') || ' ' ||
    coalesce(NEW.education_label, '') || ' ' ||
    coalesce(NEW.file_path, '')
  );
  IF position('fuehrungszeugnis' in blob) > 0
     OR position('führungszeugnis' in blob) > 0
  THEN
    NEW.document_type := 'fuehrungszeugnis';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalize_fuehrungszeugnis_document_type
  ON public.sitter_documents;
CREATE TRIGGER trg_normalize_fuehrungszeugnis_document_type
  BEFORE INSERT OR UPDATE ON public.sitter_documents
  FOR EACH ROW
  EXECUTE FUNCTION public.normalize_fuehrungszeugnis_document_type();

CREATE TABLE IF NOT EXISTS public.certificate_review_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS certificate_review_attempts_user_idx
  ON public.certificate_review_attempts (user_id, created_at);

ALTER TABLE public.certificate_review_attempts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.certificate_review_attempts FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.certificate_review_attempts FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.certificate_review_attempts FROM authenticated';
  END IF;
END $$;
