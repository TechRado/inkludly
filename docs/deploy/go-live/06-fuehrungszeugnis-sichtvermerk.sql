-- Datei 06. Sichtvermerk für Führungszeugnisse. Stand #31 e70f7ca.
-- Die Datei unter supabase/migrations wird hier nicht verändert.
-- BEGIN und COMMIT: entweder gilt die ganze Datei, oder nichts.
-- Bei einer Fehlermeldung: STOPP. Nicht noch einmal auf Ausführen klicken.
-- Wahrscheinlich kommen mehrere Rückfragen. Jede nur bestätigen, wenn sie diese Datei zeigt.

BEGIN;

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
  CONSTRAINT fuehrungszeugnis_sightings_valid_after_view CHECK (valid_until >= viewed_at),
  CONSTRAINT fuehrungszeugnis_sightings_viewed_not_future CHECK (viewed_at <= CURRENT_DATE),
  CONSTRAINT fuehrungszeugnis_sightings_max_five_years CHECK (valid_until <= (viewed_at + INTERVAL '5 years')::date)
);

CREATE INDEX IF NOT EXISTS fuehrungszeugnis_sightings_sitter_idx
  ON public.fuehrungszeugnis_sightings (sitter_profile_id, valid_until);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fuehrungszeugnis_sightings_viewed_not_future'
      AND conrelid = 'public.fuehrungszeugnis_sightings'::regclass
  ) THEN
    ALTER TABLE public.fuehrungszeugnis_sightings
      ADD CONSTRAINT fuehrungszeugnis_sightings_viewed_not_future
      CHECK (viewed_at <= CURRENT_DATE);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fuehrungszeugnis_sightings_max_five_years'
      AND conrelid = 'public.fuehrungszeugnis_sightings'::regclass
  ) THEN
    ALTER TABLE public.fuehrungszeugnis_sightings
      ADD CONSTRAINT fuehrungszeugnis_sightings_max_five_years
      CHECK (valid_until <= (viewed_at + INTERVAL '5 years')::date);
  END IF;
END $$;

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
  WITH CHECK (
    public.is_admin(auth.uid())
    AND recorded_by = auth.uid()
  );

CREATE OR REPLACE FUNCTION public.enforce_fuehrungszeugnis_sighting()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  doc public.sitter_documents%ROWTYPE;
  blob text;
BEGIN
  IF NEW.document_id IS NULL THEN
    RAISE EXCEPTION 'document_id fehlt'
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT * INTO doc
  FROM public.sitter_documents
  WHERE id = NEW.document_id;

  IF NOT FOUND OR doc.sitter_profile_id IS DISTINCT FROM NEW.sitter_profile_id THEN
    RAISE EXCEPTION 'document_id gehoert nicht zu diesem Sitter'
      USING ERRCODE = 'check_violation';
  END IF;

  blob := lower(
    coalesce(doc.document_type, '') || ' ' ||
    coalesce(doc.education_label, '') || ' ' ||
    coalesce(doc.file_path, '')
  );
  IF position('fuehrungszeugnis' in blob) = 0 AND position('führungszeugnis' in blob) = 0 THEN
    RAISE EXCEPTION 'Nur ein Fuehrungszeugnis kann eingesehen werden'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.viewed_at > CURRENT_DATE THEN
    RAISE EXCEPTION 'eingesehen am darf nicht in der Zukunft liegen'
      USING ERRCODE = 'check_violation';
  END IF;

  NEW.recorded_by := auth.uid();

  IF auth.uid() IS NOT NULL THEN
    INSERT INTO public.audit_logs (user_id, action, target_type, target_id, metadata)
    VALUES (
      auth.uid(),
      'create',
      'sitter_document',
      NEW.document_id,
      jsonb_build_object(
        'sighting', true,
        'sitter_profile_id', NEW.sitter_profile_id,
        'viewed_at', NEW.viewed_at,
        'valid_until', NEW.valid_until
      )
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_fuehrungszeugnis_sighting
  ON public.fuehrungszeugnis_sightings;
CREATE TRIGGER trg_enforce_fuehrungszeugnis_sighting
  BEFORE INSERT ON public.fuehrungszeugnis_sightings
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_fuehrungszeugnis_sighting();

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

DROP TRIGGER IF EXISTS trg_block_document_delete_after_sighting
  ON public.sitter_documents;
CREATE TRIGGER trg_block_document_delete_after_sighting
  BEFORE DELETE ON public.sitter_documents
  FOR EACH ROW
  EXECUTE FUNCTION public.block_document_delete_after_sighting();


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
-- Wirksame Freigabe. Gespeichertes is_verified gilt nicht von allein.
-- Vergleich als Datum, wie im Freigabe-Trigger: valid_until >= CURRENT_DATE.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.sitter_fuehrungszeugnis_current(_sitter_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.fuehrungszeugnis_sightings s
    WHERE s.sitter_profile_id = _sitter_profile_id
      AND s.valid_until >= CURRENT_DATE
  );
$$;

CREATE OR REPLACE FUNCTION public.sitter_verification_ranking_points(_sitter_profile_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT CASE
    WHEN public.sitter_fuehrungszeugnis_current(_sitter_profile_id) THEN 50
    ELSE 0
  END;
$$;

CREATE OR REPLACE VIEW public.sitter_verification_effective
WITH (security_invoker = false) AS
SELECT
  sp.id AS sitter_profile_id,
  public.sitter_fuehrungszeugnis_current(sp.id) AS is_verified,
  public.sitter_verification_ranking_points(sp.id) AS ranking_points,
  CASE
    WHEN public.sitter_fuehrungszeugnis_current(sp.id) THEN 'manual_approved'
    ELSE 'pending'
  END AS verification_status,
  (
    SELECT max(s.viewed_at)
    FROM public.fuehrungszeugnis_sightings s
    WHERE s.sitter_profile_id = sp.id
      AND s.valid_until >= CURRENT_DATE
  ) AS viewed_at
FROM public.sitter_profiles sp;

REVOKE ALL ON FUNCTION public.sitter_fuehrungszeugnis_current(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sitter_verification_ranking_points(uuid) FROM PUBLIC;
REVOKE ALL ON TABLE public.sitter_verification_effective FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.sitter_fuehrungszeugnis_current(uuid) FROM anon';
    EXECUTE 'REVOKE ALL ON FUNCTION public.sitter_verification_ranking_points(uuid) FROM anon';
    EXECUTE 'REVOKE ALL ON TABLE public.sitter_verification_effective FROM anon';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.sitter_fuehrungszeugnis_current(uuid) TO anon';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.sitter_verification_ranking_points(uuid) TO anon';
    EXECUTE 'GRANT SELECT ON TABLE public.sitter_verification_effective TO anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.sitter_fuehrungszeugnis_current(uuid) FROM authenticated';
    EXECUTE 'REVOKE ALL ON FUNCTION public.sitter_verification_ranking_points(uuid) FROM authenticated';
    EXECUTE 'REVOKE ALL ON TABLE public.sitter_verification_effective FROM authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.sitter_fuehrungszeugnis_current(uuid) TO authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.sitter_verification_ranking_points(uuid) TO authenticated';
    EXECUTE 'GRANT SELECT ON TABLE public.sitter_verification_effective TO authenticated';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.get_matching_sitters(
  _parent_plz text,
  _care_needs text[] DEFAULT '{}'::text[],
  _parent_city text DEFAULT ''::text,
  _child_languages text[] DEFAULT '{}'::text[],
  _allergic_to_pets boolean DEFAULT false,
  _smoke_sensitive boolean DEFAULT false
)
 RETURNS TABLE(sitter_profile_id uuid, profile_id uuid, full_name text, avatar_url text, city text, bio text, postal_code text, user_id uuid, experience_years integer, hourly_rate numeric, max_radius_km integer, is_verified boolean, is_highlighted boolean, highlight_expires_at timestamp with time zone, has_pets boolean, is_smoker boolean, languages text[], native_languages text[], setting_preference text[], sitter_plz text, distance_km numeric, radius_ok boolean, matched_needs text[], skills_ok boolean, is_full_match boolean, match_score integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path = pg_catalog, public
AS $function$
DECLARE
  parent_lat NUMERIC;
  parent_lon NUMERIC;
  clean_parent_city TEXT;
  child_langs_lower TEXT[];
BEGIN
  clean_parent_city := LOWER(TRIM(COALESCE(_parent_city, '')));

  IF _parent_plz IS NOT NULL AND _parent_plz != '' THEN
    SELECT g.lat, g.lon INTO parent_lat, parent_lon
    FROM plz_geodata g WHERE g.plz = _parent_plz LIMIT 1;
  END IF;

  IF _child_languages IS NOT NULL AND array_length(_child_languages, 1) > 0 THEN
    SELECT array_agg(LOWER(TRIM(l))) INTO child_langs_lower
    FROM unnest(_child_languages) AS l
    WHERE l IS NOT NULL AND TRIM(l) != '';
  END IF;

  RETURN QUERY
  WITH sitter_data AS (
    SELECT
      sp.id AS sp_id, sp.profile_id AS sp_profile_id,
      p.full_name, p.avatar_url, p.city, p.bio, p.postal_code, p.user_id,
      sp.experience_years, sp.hourly_rate, sp.max_radius_km,
      public.sitter_fuehrungszeugnis_current(sp.id) AS is_verified,
      sp.is_highlighted, sp.highlight_expires_at,
      sp.has_pets, sp.is_smoker, sp.languages, sp.native_languages,
      sp.setting_preference, p.postal_code AS s_plz
    FROM sitter_profiles sp
    JOIN profiles p ON p.id = sp.profile_id
    WHERE p.is_blocked = false
      AND (NOT _allergic_to_pets OR COALESCE(sp.has_pets, false) = false)
      AND (NOT _smoke_sensitive OR COALESCE(sp.is_smoker, false) = false)
      AND (
        child_langs_lower IS NULL
        OR EXISTS (
          SELECT 1
          FROM unnest(COALESCE(sp.languages, '{}') || COALESCE(sp.native_languages, '{}')) AS sl
          WHERE LOWER(TRIM(sl)) = ANY(child_langs_lower)
        )
      )
  ),
  sitter_competencies AS (
    SELECT
      scc.sitter_profile_id,
      expand_sitter_competencies(array_agg(scc.care_need_type::text)) AS competencies
    FROM sitter_care_competencies scc
    GROUP BY scc.sitter_profile_id
  ),
  computed AS (
    SELECT
      sd.*,
      COALESCE(sc.competencies, '{}') AS competencies,
      (clean_parent_city != '' AND LOWER(TRIM(COALESCE(sd.city, ''))) = clean_parent_city) AS same_city,
      CASE
        WHEN parent_lat IS NOT NULL AND sd.s_plz IS NOT NULL THEN (
          SELECT calculate_distance_km(parent_lat, parent_lon, g.lat, g.lon)
          FROM plz_geodata g WHERE g.plz = sd.s_plz LIMIT 1
        )
        ELSE NULL
      END AS dist,
      CASE
        WHEN array_length(_care_needs, 1) IS NULL OR array_length(_care_needs, 1) = 0 THEN _care_needs
        ELSE (
          SELECT COALESCE(array_agg(n), '{}')
          FROM unnest(_care_needs) AS n
          WHERE n = ANY(COALESCE(sc.competencies, '{}'))
        )
      END AS m_needs
    FROM sitter_data sd
    LEFT JOIN sitter_competencies sc ON sc.sitter_profile_id = sd.sp_id
  ),
  final AS (
    SELECT
      c.*,
      CASE
        WHEN c.same_city THEN true
        WHEN c.dist IS NOT NULL AND c.dist <= c.max_radius_km THEN true
        ELSE false
      END AS r_ok,
      CASE
        WHEN array_length(_care_needs, 1) IS NULL OR array_length(_care_needs, 1) = 0 THEN true
        WHEN array_length(c.m_needs, 1) = array_length(_care_needs, 1) THEN true
        ELSE false
      END AS s_ok
    FROM computed c
  )
  SELECT
    f.sp_id, f.sp_profile_id, f.full_name, f.avatar_url, f.city, f.bio,
    f.postal_code, f.user_id, f.experience_years, f.hourly_rate, f.max_radius_km,
    f.is_verified, f.is_highlighted, f.highlight_expires_at, f.has_pets, f.is_smoker,
    f.languages, f.native_languages, f.setting_preference, f.s_plz,
    CASE WHEN f.same_city THEN 0.0 ELSE ROUND(f.dist, 1) END,
    f.r_ok, f.m_needs, f.s_ok, (f.r_ok AND f.s_ok),
    CASE
      WHEN f.r_ok AND f.s_ok THEN 100
      WHEN f.s_ok THEN 70
      WHEN f.r_ok THEN 50
      WHEN array_length(_care_needs, 1) > 0 AND array_length(f.m_needs, 1) > 0
      THEN (array_length(f.m_needs, 1) * 40 / array_length(_care_needs, 1))
      ELSE 0
    END::INTEGER
  FROM final f
  ORDER BY
    CASE WHEN f.r_ok AND f.s_ok THEN 0 ELSE 1 END,
    CASE
      WHEN f.r_ok AND f.s_ok THEN 100
      WHEN f.s_ok THEN 70
      WHEN f.r_ok THEN 50
      ELSE 0
    END DESC;
END;
$function$;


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

CREATE OR REPLACE FUNCTION public.consume_certificate_review_attempt(_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  attempt_id uuid;
  n integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(_user_id::text, 0));

  INSERT INTO public.certificate_review_attempts (user_id)
  VALUES (_user_id)
  RETURNING id INTO attempt_id;

  SELECT count(*)::integer INTO n
  FROM public.certificate_review_attempts
  WHERE user_id = _user_id
    AND created_at >= now() - interval '1 hour';

  IF n > 10 THEN
    DELETE FROM public.certificate_review_attempts WHERE id = attempt_id;
    RETURN false;
  END IF;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_certificate_review_attempt(uuid) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.consume_certificate_review_attempt(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.consume_certificate_review_attempt(uuid) FROM authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.consume_certificate_review_attempt(uuid) TO service_role';
  END IF;
END $$;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261216000600', 'fuehrungszeugnis_sighting');

COMMIT;
