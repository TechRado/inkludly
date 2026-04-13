
CREATE OR REPLACE FUNCTION public.get_matching_sitters(
  _parent_plz TEXT,
  _care_needs TEXT[] DEFAULT '{}',
  _parent_city TEXT DEFAULT ''
)
RETURNS TABLE (
  sitter_profile_id UUID,
  profile_id UUID,
  full_name TEXT,
  avatar_url TEXT,
  city TEXT,
  bio TEXT,
  postal_code TEXT,
  user_id UUID,
  experience_years INTEGER,
  hourly_rate NUMERIC,
  max_radius_km INTEGER,
  is_verified BOOLEAN,
  is_highlighted BOOLEAN,
  highlight_expires_at TIMESTAMPTZ,
  has_pets BOOLEAN,
  is_smoker BOOLEAN,
  languages TEXT[],
  setting_preference TEXT[],
  sitter_plz TEXT,
  distance_km NUMERIC,
  radius_ok BOOLEAN,
  matched_needs TEXT[],
  skills_ok BOOLEAN,
  is_full_match BOOLEAN,
  match_score INTEGER
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  parent_lat NUMERIC;
  parent_lon NUMERIC;
  clean_parent_city TEXT;
BEGIN
  clean_parent_city := LOWER(TRIM(COALESCE(_parent_city, '')));

  -- Resolve parent PLZ to coordinates
  IF _parent_plz IS NOT NULL AND _parent_plz != '' THEN
    SELECT g.lat, g.lon INTO parent_lat, parent_lon
    FROM plz_geodata g WHERE g.plz = _parent_plz LIMIT 1;
  END IF;

  RETURN QUERY
  WITH sitter_data AS (
    SELECT
      sp.id AS sp_id,
      sp.profile_id AS sp_profile_id,
      p.full_name,
      p.avatar_url,
      p.city,
      p.bio,
      p.postal_code,
      p.user_id,
      sp.experience_years,
      sp.hourly_rate,
      sp.max_radius_km,
      sp.is_verified,
      sp.is_highlighted,
      sp.highlight_expires_at,
      sp.has_pets,
      sp.is_smoker,
      sp.languages,
      sp.setting_preference,
      p.postal_code AS s_plz
    FROM sitter_profiles sp
    JOIN profiles p ON p.id = sp.profile_id
    WHERE p.is_blocked = false
  ),
  sitter_competencies AS (
    SELECT
      scc.sitter_profile_id,
      array_agg(scc.care_need_type::text) AS competencies
    FROM sitter_care_competencies scc
    GROUP BY scc.sitter_profile_id
  ),
  computed AS (
    SELECT
      sd.*,
      COALESCE(sc.competencies, '{}') AS competencies,
      -- Same-city check (case-insensitive)
      (clean_parent_city != '' AND LOWER(TRIM(COALESCE(sd.city, ''))) = clean_parent_city) AS same_city,
      -- Distance calculation via PLZ
      CASE
        WHEN parent_lat IS NOT NULL AND sd.s_plz IS NOT NULL THEN (
          SELECT calculate_distance_km(parent_lat, parent_lon, g.lat, g.lon)
          FROM plz_geodata g WHERE g.plz = sd.s_plz LIMIT 1
        )
        ELSE NULL
      END AS dist,
      -- Matched needs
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
      -- radius_ok: same city OR distance <= max_radius
      CASE
        WHEN c.same_city THEN true
        WHEN c.dist IS NOT NULL AND c.dist <= c.max_radius_km THEN true
        ELSE false
      END AS r_ok,
      -- skills_ok
      CASE
        WHEN array_length(_care_needs, 1) IS NULL OR array_length(_care_needs, 1) = 0 THEN true
        WHEN array_length(c.m_needs, 1) = array_length(_care_needs, 1) THEN true
        ELSE false
      END AS s_ok
    FROM computed c
  )
  SELECT
    f.sp_id,
    f.sp_profile_id,
    f.full_name,
    f.avatar_url,
    f.city,
    f.bio,
    f.postal_code,
    f.user_id,
    f.experience_years,
    f.hourly_rate,
    f.max_radius_km,
    f.is_verified,
    f.is_highlighted,
    f.highlight_expires_at,
    f.has_pets,
    f.is_smoker,
    f.languages,
    f.setting_preference,
    f.s_plz,
    CASE WHEN f.same_city THEN 0.0 ELSE ROUND(f.dist, 1) END,
    f.r_ok,
    f.m_needs,
    f.s_ok,
    -- is_full_match
    (f.r_ok AND f.s_ok),
    -- match_score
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
