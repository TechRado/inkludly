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
-- Art. 10: Kopie loeschen, sobald der Sichtvermerk steht.
-- Unbearbeitete Kopien: 30 Tage. Ein Admin soll den Vermerk in einem
-- Werktag-Zyklus inklusive kurzer Abwesenheit schaffen. Laenger bleibt
-- eine Strafregister-Kopie nicht im Bucket. Alte KI-Auszuege in
-- sitter_verifications bleiben stehen.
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

CREATE OR REPLACE FUNCTION public.purge_fuehrungszeugnis_copy_on_sighting()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  stored_path text;
BEGIN
  IF NEW.document_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT d.file_path INTO stored_path
  FROM public.sitter_documents d
  WHERE d.id = NEW.document_id;

  IF stored_path IS NOT NULL AND stored_path <> '' THEN
    DELETE FROM storage.objects
    WHERE bucket_id = 'sitter-documents'
      AND name = stored_path;
  END IF;

  UPDATE public.sitter_documents
  SET copy_purged_at = now()
  WHERE id = NEW.document_id
    AND copy_purged_at IS NULL;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_purge_fuehrungszeugnis_copy_on_sighting
  ON public.fuehrungszeugnis_sightings;
CREATE TRIGGER trg_purge_fuehrungszeugnis_copy_on_sighting
  AFTER INSERT ON public.fuehrungszeugnis_sightings
  FOR EACH ROW
  EXECUTE FUNCTION public.purge_fuehrungszeugnis_copy_on_sighting();

CREATE OR REPLACE FUNCTION public.purge_unprocessed_fuehrungszeugnis_copies()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  removed integer := 0;
  rec record;
  retention_days integer := public.fuehrungszeugnis_unprocessed_retention_days();
BEGIN
  IF NOT (
    public.is_db_migration_actor()
    OR (auth.uid() IS NOT NULL AND public.is_admin(auth.uid()))
  ) THEN
    RAISE EXCEPTION 'Nur Admins duerfen unbearbeitete Fuehrungszeugnis-Kopien loeschen'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  FOR rec IN
    SELECT d.id, d.file_path
    FROM public.sitter_documents d
    WHERE d.copy_purged_at IS NULL
      AND d.created_at < now() - make_interval(days => retention_days)
      AND NOT EXISTS (
        SELECT 1
        FROM public.fuehrungszeugnis_sightings s
        WHERE s.document_id = d.id
      )
      AND (
        d.document_type ILIKE '%fuehrungszeugnis%'
        OR d.document_type ILIKE '%führungszeugnis%'
        OR coalesce(d.education_label, '') ILIKE '%fuehrungszeugnis%'
        OR coalesce(d.education_label, '') ILIKE '%führungszeugnis%'
        OR d.file_path ILIKE '%fuehrungszeugnis%'
        OR d.file_path ILIKE '%führungszeugnis%'
      )
  LOOP
    IF rec.file_path IS NOT NULL AND rec.file_path <> '' THEN
      DELETE FROM storage.objects
      WHERE bucket_id = 'sitter-documents'
        AND name = rec.file_path;
    END IF;

    UPDATE public.sitter_documents
    SET copy_purged_at = now()
    WHERE id = rec.id;

    removed := removed + 1;
  END LOOP;

  RETURN removed;
END;
$$;

REVOKE ALL ON FUNCTION public.fuehrungszeugnis_unprocessed_retention_days() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.purge_fuehrungszeugnis_copy_on_sighting() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.purge_unprocessed_fuehrungszeugnis_copies() FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.purge_unprocessed_fuehrungszeugnis_copies() FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.purge_unprocessed_fuehrungszeugnis_copies() FROM authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.purge_unprocessed_fuehrungszeugnis_copies() TO authenticated';
  END IF;
END $$;

DROP POLICY IF EXISTS "Admins can delete sitter documents" ON storage.objects;
CREATE POLICY "Admins can delete sitter documents"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'sitter-documents' AND public.is_admin(auth.uid()));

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
