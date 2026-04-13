
CREATE OR REPLACE FUNCTION public.get_matching_sitters(
  _parent_plz TEXT,
  _care_needs TEXT[] DEFAULT '{}'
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
BEGIN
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
      -- Distance calculation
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
  )
  SELECT
    c.sp_id,
    c.sp_profile_id,
    c.full_name,
    c.avatar_url,
    c.city,
    c.bio,
    c.postal_code,
    c.user_id,
    c.experience_years,
    c.hourly_rate,
    c.max_radius_km,
    c.is_verified,
    c.is_highlighted,
    c.highlight_expires_at,
    c.has_pets,
    c.is_smoker,
    c.languages,
    c.setting_preference,
    c.s_plz,
    ROUND(c.dist, 1),
    -- radius_ok
    CASE WHEN c.dist IS NOT NULL AND c.dist <= c.max_radius_km THEN true ELSE false END,
    c.m_needs,
    -- skills_ok
    CASE
      WHEN array_length(_care_needs, 1) IS NULL OR array_length(_care_needs, 1) = 0 THEN true
      WHEN array_length(c.m_needs, 1) = array_length(_care_needs, 1) THEN true
      ELSE false
    END,
    -- is_full_match
    CASE
      WHEN (c.dist IS NOT NULL AND c.dist <= c.max_radius_km)
        AND (array_length(_care_needs, 1) IS NULL OR array_length(_care_needs, 1) = 0 OR array_length(c.m_needs, 1) = array_length(_care_needs, 1))
      THEN true
      ELSE false
    END,
    -- match_score
    CASE
      WHEN (c.dist IS NOT NULL AND c.dist <= c.max_radius_km)
        AND (array_length(_care_needs, 1) IS NULL OR array_length(_care_needs, 1) = 0 OR array_length(c.m_needs, 1) = array_length(_care_needs, 1))
      THEN 100
      WHEN (array_length(_care_needs, 1) IS NULL OR array_length(_care_needs, 1) = 0 OR array_length(c.m_needs, 1) = array_length(_care_needs, 1))
      THEN 70
      WHEN (c.dist IS NOT NULL AND c.dist <= c.max_radius_km)
      THEN 50
      WHEN array_length(_care_needs, 1) > 0 AND array_length(c.m_needs, 1) > 0
      THEN (array_length(c.m_needs, 1) * 40 / array_length(_care_needs, 1))
      ELSE 0
    END::INTEGER
  FROM computed c
  ORDER BY
    CASE
      WHEN (c.dist IS NOT NULL AND c.dist <= c.max_radius_km)
        AND (array_length(_care_needs, 1) IS NULL OR array_length(_care_needs, 1) = 0 OR array_length(c.m_needs, 1) = array_length(_care_needs, 1))
      THEN 0
      ELSE 1
    END,
    CASE
      WHEN (c.dist IS NOT NULL AND c.dist <= c.max_radius_km)
        AND (array_length(_care_needs, 1) IS NULL OR array_length(_care_needs, 1) = 0 OR array_length(c.m_needs, 1) = array_length(_care_needs, 1))
      THEN 100
      WHEN (array_length(_care_needs, 1) IS NULL OR array_length(_care_needs, 1) = 0 OR array_length(c.m_needs, 1) = array_length(_care_needs, 1))
      THEN 70
      WHEN (c.dist IS NOT NULL AND c.dist <= c.max_radius_km)
      THEN 50
      ELSE 0
    END DESC;
END;
$$;
