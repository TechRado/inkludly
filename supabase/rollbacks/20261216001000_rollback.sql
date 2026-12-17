-- Rollback fuer 20261216001000_matching_hard_filters_50km.sql.
-- Stellt get_matching_sitters aus 20261216000600 wieder her (alle nicht
-- gesperrten Sitter, unpassende und weit entfernte nur nach unten sortiert)
-- und entfernt die Pruefung max_radius_km 1 bis 50.
-- Werte, die die Migration von ueber 50 auf 50 gesenkt hat, bleiben bei 50.
-- Das Frontend aus #75 zeigt danach trotzdem keine Prozentwerte.
-- Im SQL-Editor als postgres ausfuehren, nicht mit einem User-JWT.
-- Danach: DELETE FROM supabase_migrations.schema_migrations WHERE version = '20261216001000';

ALTER TABLE public.sitter_profiles
  DROP CONSTRAINT IF EXISTS sitter_profiles_max_radius_km_range;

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
