
-- 1. Add new enum values
ALTER TYPE care_need_type ADD VALUE IF NOT EXISTS 'autismus_asperger';
ALTER TYPE care_need_type ADD VALUE IF NOT EXISTS 'autismus_non_speaking';
ALTER TYPE care_need_type ADD VALUE IF NOT EXISTS 'autismus_pda';
ALTER TYPE care_need_type ADD VALUE IF NOT EXISTS 'rett_syndrom';
ALTER TYPE care_need_type ADD VALUE IF NOT EXISTS 'angelman_syndrom';
ALTER TYPE care_need_type ADD VALUE IF NOT EXISTS 'laehmung';
ALTER TYPE care_need_type ADD VALUE IF NOT EXISTS 'prothesen_orthesen';
ALTER TYPE care_need_type ADD VALUE IF NOT EXISTS 'sprachstoerungen';
ALTER TYPE care_need_type ADD VALUE IF NOT EXISTS 'komplexe_med_beduerfnisse';

-- 2. Add severity column to child_care_needs
ALTER TABLE public.child_care_needs
  ADD COLUMN IF NOT EXISTS severity text;

-- Validation trigger (no CHECK constraint, per project rules)
CREATE OR REPLACE FUNCTION public.validate_child_care_need_severity()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.severity IS NOT NULL AND NEW.severity NOT IN ('mild', 'moderate', 'intensive') THEN
    RAISE EXCEPTION 'Invalid severity value: %. Must be mild, moderate or intensive.', NEW.severity
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_severity_trg ON public.child_care_needs;
CREATE TRIGGER validate_severity_trg
  BEFORE INSERT OR UPDATE ON public.child_care_needs
  FOR EACH ROW EXECUTE FUNCTION public.validate_child_care_need_severity();

-- 3. Helper: expand sitter competencies with sub-types
CREATE OR REPLACE FUNCTION public.expand_sitter_competencies(_comps text[])
RETURNS text[]
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT ARRAY(
    SELECT DISTINCT v FROM (
      SELECT unnest(_comps) AS v
      UNION
      SELECT sub FROM (VALUES
        ('autismus_spektrum', 'autismus_asperger'),
        ('autismus_spektrum', 'autismus_non_speaking'),
        ('autismus_spektrum', 'autismus_pda')
      ) AS h(parent, sub)
      WHERE h.parent = ANY(_comps)
    ) x
  );
$$;

-- 4. Recreate get_matching_sitters using expanded competencies
DROP FUNCTION IF EXISTS public.get_matching_sitters(text, text[], text);

CREATE OR REPLACE FUNCTION public.get_matching_sitters(
  _parent_plz text,
  _care_needs text[] DEFAULT '{}'::text[],
  _parent_city text DEFAULT ''::text
)
RETURNS TABLE(
  sitter_profile_id uuid, profile_id uuid, full_name text, avatar_url text,
  city text, bio text, postal_code text, user_id uuid,
  experience_years integer, hourly_rate numeric, max_radius_km integer,
  is_verified boolean, is_highlighted boolean, highlight_expires_at timestamp with time zone,
  has_pets boolean, is_smoker boolean,
  languages text[], native_languages text[], setting_preference text[],
  sitter_plz text, distance_km numeric, radius_ok boolean,
  matched_needs text[], skills_ok boolean, is_full_match boolean, match_score integer
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  parent_lat NUMERIC;
  parent_lon NUMERIC;
  clean_parent_city TEXT;
BEGIN
  clean_parent_city := LOWER(TRIM(COALESCE(_parent_city, '')));

  IF _parent_plz IS NOT NULL AND _parent_plz != '' THEN
    SELECT g.lat, g.lon INTO parent_lat, parent_lon
    FROM plz_geodata g WHERE g.plz = _parent_plz LIMIT 1;
  END IF;

  RETURN QUERY
  WITH sitter_data AS (
    SELECT
      sp.id AS sp_id, sp.profile_id AS sp_profile_id,
      p.full_name, p.avatar_url, p.city, p.bio, p.postal_code, p.user_id,
      sp.experience_years, sp.hourly_rate, sp.max_radius_km,
      sp.is_verified, sp.is_highlighted, sp.highlight_expires_at,
      sp.has_pets, sp.is_smoker, sp.languages, sp.native_languages,
      sp.setting_preference, p.postal_code AS s_plz
    FROM sitter_profiles sp
    JOIN profiles p ON p.id = sp.profile_id
    WHERE p.is_blocked = false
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
$$;
