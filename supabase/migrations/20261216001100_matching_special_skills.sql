-- #76: Eltern und Sitter wählen Fähigkeiten aus demselben Katalog
-- (SPECIAL_SKILLS_OPTIONS in src/lib/matchingCatalog.ts).
--
-- 1. sitter_special_skills bekommt can_do. true heißt "kann ich",
--    false heißt "mache ich nicht". Bestehende Zeilen bleiben "kann ich".
-- 2. get_matching_sitters bekommt _required_skills (Fähigkeiten, die das
--    Kind braucht). Ein Sitter erscheint nur, wenn er jede davon mit
--    "kann ich" angegeben hat. "mache ich nicht" oder keine Angabe schließt
--    ihn aus. Ohne nötige Fähigkeiten gilt der Filter nicht.
-- Alle Filter aus 20261216001000 bleiben unverändert (Bedarfe, 50 km,
-- Radius des Sitters, PLZ und Geodaten, Tiere, Rauch, Sprachen),
-- ebenso Rückgabespalten und Reihenfolge.
-- Der neue Parameter hat einen Default. Das alte Frontend ruft die Funktion
-- weiter mit sechs Parametern auf und bekommt dasselbe wie mit 001000.
-- Die alte Signatur mit sechs Parametern wird entfernt, sonst wäre der
-- Aufruf über PostgREST mehrdeutig.
-- Idempotent: ADD COLUMN IF NOT EXISTS, DROP FUNCTION IF EXISTS,
-- CREATE OR REPLACE.

-- ---------------------------------------------------------------------------
-- Sitter: "kann ich" / "mache ich nicht"
-- ---------------------------------------------------------------------------

ALTER TABLE public.sitter_special_skills
  ADD COLUMN IF NOT EXISTS can_do boolean NOT NULL DEFAULT true;

-- ---------------------------------------------------------------------------
-- Suche
-- ---------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.get_matching_sitters(text, text[], text, text[], boolean, boolean);

CREATE OR REPLACE FUNCTION public.get_matching_sitters(
  _parent_plz text,
  _care_needs text[] DEFAULT '{}'::text[],
  _parent_city text DEFAULT ''::text,
  _child_languages text[] DEFAULT '{}'::text[],
  _allergic_to_pets boolean DEFAULT false,
  _smoke_sensitive boolean DEFAULT false,
  _required_skills text[] DEFAULT '{}'::text[]
)
 RETURNS TABLE(sitter_profile_id uuid, profile_id uuid, full_name text, avatar_url text, city text, bio text, postal_code text, user_id uuid, experience_years integer, hourly_rate numeric, max_radius_km integer, is_verified boolean, is_highlighted boolean, highlight_expires_at timestamp with time zone, has_pets boolean, is_smoker boolean, languages text[], native_languages text[], setting_preference text[], sitter_plz text, distance_km numeric, radius_ok boolean, matched_needs text[], skills_ok boolean, is_full_match boolean, match_score integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path = pg_catalog, public
AS $function$
DECLARE
  max_search_km CONSTANT NUMERIC := 50;
  parent_lat NUMERIC;
  parent_lon NUMERIC;
  needs TEXT[];
  req_skills TEXT[];
  child_langs_lower TEXT[];
BEGIN
  -- _parent_city zählt nicht mehr. Ohne Geodaten keine Entfernung,
  -- also auch kein Treffer.
  IF _parent_plz IS NULL OR TRIM(_parent_plz) = '' THEN
    RETURN;
  END IF;

  SELECT g.lat, g.lon INTO parent_lat, parent_lon
  FROM plz_geodata g WHERE g.plz = TRIM(_parent_plz) LIMIT 1;

  IF parent_lat IS NULL OR parent_lon IS NULL THEN
    RETURN;
  END IF;

  SELECT COALESCE(array_agg(DISTINCT n), '{}') INTO needs
  FROM unnest(COALESCE(_care_needs, '{}'::text[])) AS n
  WHERE n IS NOT NULL AND TRIM(n) != '';

  SELECT COALESCE(array_agg(DISTINCT TRIM(k)), '{}') INTO req_skills
  FROM unnest(COALESCE(_required_skills, '{}'::text[])) AS k
  WHERE k IS NOT NULL AND TRIM(k) != '';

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
      sp.setting_preference, p.postal_code AS s_plz,
      calculate_distance_km(parent_lat, parent_lon, sg.lat, sg.lon) AS dist
    FROM sitter_profiles sp
    JOIN profiles p ON p.id = sp.profile_id
    JOIN LATERAL (
      SELECT g.lat, g.lon
      FROM plz_geodata g
      WHERE g.plz = TRIM(p.postal_code)
      LIMIT 1
    ) sg ON true
    WHERE p.is_blocked = false
      AND p.postal_code IS NOT NULL
      AND TRIM(p.postal_code) != ''
      AND sg.lat IS NOT NULL
      AND sg.lon IS NOT NULL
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
  in_radius AS (
    SELECT sd.*
    FROM sitter_data sd
    WHERE sd.dist IS NOT NULL
      AND sd.dist <= LEAST(COALESCE(sd.max_radius_km, 0)::numeric, max_search_km)
  ),
  sitter_competencies AS (
    SELECT
      scc.sitter_profile_id,
      expand_sitter_competencies(array_agg(scc.care_need_type::text)) AS competencies
    FROM sitter_care_competencies scc
    WHERE scc.sitter_profile_id IN (SELECT r.sp_id FROM in_radius r)
    GROUP BY scc.sitter_profile_id
  ),
  matched AS (
    SELECT
      r.*,
      COALESCE(sc.competencies, '{}') AS competencies
    FROM in_radius r
    LEFT JOIN sitter_competencies sc ON sc.sitter_profile_id = r.sp_id
    -- Alle Bedarfe des Kindes muessen abgedeckt sein.
    WHERE needs <@ COALESCE(sc.competencies, '{}')
      -- #76: Jede nötige Fähigkeit muss mit "kann ich" angegeben sein.
      AND NOT EXISTS (
        SELECT 1
        FROM unnest(req_skills) AS rk
        WHERE NOT EXISTS (
          SELECT 1
          FROM sitter_special_skills ss
          WHERE ss.sitter_profile_id = r.sp_id
            AND ss.skill_key = rk
            AND ss.can_do
        )
      )
  )
  SELECT
    m.sp_id, m.sp_profile_id, m.full_name, m.avatar_url, m.city, m.bio,
    m.postal_code, m.user_id, m.experience_years, m.hourly_rate, m.max_radius_km,
    m.is_verified, m.is_highlighted, m.highlight_expires_at, m.has_pets, m.is_smoker,
    m.languages, m.native_languages, m.setting_preference, m.s_plz,
    ROUND(m.dist, 0),
    true,
    needs,
    true,
    true,
    100
  FROM matched m
  ORDER BY
    COALESCE(m.experience_years, 0) DESC,
    m.dist ASC,
    m.sp_id;
END;
$function$;
