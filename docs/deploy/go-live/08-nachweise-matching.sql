-- Datei 08. Nachweise, Matching, Löschfristen (Migrationen 0900 bis 1400).
-- PRs: #71 (0900), #82 (1000), #84 (1100), #86 (1200), #88 (1300), #91 (1400).
-- Die Dateien unter supabase/migrations werden hier nicht verändert, nur in
-- Reihenfolge hintereinander gesetzt.
-- BEGIN und COMMIT: entweder gilt die ganze Datei, oder nichts.
-- Löscht keine Zeilen und keine Dateien. Einzige Datenänderung: Sitter mit
-- einem Radius über 50 km stehen danach auf 50 km (1000).
-- Wahrscheinlich kommt die Rückfrage "Run anyway". Nur bestätigen, wenn diese
-- Datei im Editor steht.
-- Bei einer Fehlermeldung: STOPP. Nicht noch einmal auf Ausführen klicken.
-- Danach Datei 08b (nur lesen).

BEGIN;

-- ======================================================================
-- 20261216000900_fuehrungszeugnis_retention_7_days.sql
-- ======================================================================

-- #41, Weg B (Entscheidung Alex 16.12.2026):
-- Nicht eingesehene Führungszeugnis-Kopien werden 7 Tage nach dem Upload
-- gelöscht (bisher 30). Nach 3 Tagen ohne Sichtvermerk bekommen die Admins
-- eine Erinnerung. Gelöscht wird weiter nur in der Edge Function
-- purge-fuehrungszeugnis-copies über die Storage-API, nie hier in SQL.
--
-- Versionsplatz 20261216000900: 0500 (#26) und 0800 (#28) sind offene PRs.
-- Ändert keine gemergte Migration. Löscht keine Zeilen und keine Dateien.
-- Idempotent: zweimal ausführen schadet nicht.
--
-- Zeitplan: täglich 03:15 UTC über pg_cron + pg_net, nur wenn beide
-- Extensions auf dem Server verfügbar sind. Sonst bricht die Datei NICHT ab,
-- sondern meldet einen NOTICE; dann gilt der Schritt in
-- docs/deploy/GO-LIVE-ALEX.md (Teil 3).
--
-- Kein Geheimnis in dieser Datei. Das Zeitplan-Geheimnis erzeugt die
-- Datenbank selbst zufällig und legt es im Vault ab. Niemand muss es sehen
-- oder abtippen. Die Edge Function prüft es per RPC
-- fuehrungszeugnis_purge_cron_secret_ok (nur service_role).
-- Der Bearer-Token im Zeitplan ist der öffentliche Publishable-Key aus .env;
-- er gibt keine Rechte, er braucht nur das Gateway (verify_jwt).
--
-- Rückweg: supabase/rollbacks/20261216000900_rollback.sql
-- Einspiel-Notiz: docs/deploy/20261216000900.md

-- 1. Frist 7 Tage (Dokumentation für SQL, die Function nutzt ihre Konstante)
CREATE OR REPLACE FUNCTION public.fuehrungszeugnis_unprocessed_retention_days()
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
  SELECT 7;
$$;

REVOKE ALL ON FUNCTION public.fuehrungszeugnis_unprocessed_retention_days() FROM PUBLIC;

-- 2. Erinnerung nur einmal je Dokument
ALTER TABLE public.sitter_documents
  ADD COLUMN IF NOT EXISTS sighting_reminder_sent_at timestamptz;

-- 3. Zeitplan-Geheimnis im Vault, zufällig erzeugt
DO $$
BEGIN
  IF to_regclass('vault.decrypted_secrets') IS NULL THEN
    RAISE NOTICE 'vault fehlt: Zeitplan-Geheimnis nicht angelegt. Schritt in GO-LIVE-ALEX.md Teil 3 nutzen.';
    RETURN;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets WHERE name = 'purge_fuehrungszeugnis_cron_secret'
  ) THEN
    PERFORM vault.create_secret(
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      'purge_fuehrungszeugnis_cron_secret',
      'Zeitplan purge-fuehrungszeugnis-copies (#41). Nicht weitergeben.'
    );
  END IF;
END $$;

-- 4. Prüfung des Geheimnisses für die Edge Function. Gibt nur true/false
--    zurück, nie den Wert. plpgsql: kein Fehler beim Anlegen, wenn der
--    Vault fehlt; dann ist das Ergebnis immer false.
CREATE OR REPLACE FUNCTION public.fuehrungszeugnis_purge_cron_secret_ok(_candidate text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  expected text;
BEGIN
  IF _candidate IS NULL OR length(_candidate) < 32 THEN
    RETURN false;
  END IF;
  IF to_regclass('vault.decrypted_secrets') IS NULL THEN
    RETURN false;
  END IF;
  EXECUTE 'SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = $1 LIMIT 1'
    INTO expected
    USING 'purge_fuehrungszeugnis_cron_secret';
  IF expected IS NULL THEN
    RETURN false;
  END IF;
  RETURN expected = _candidate;
END;
$$;

REVOKE ALL ON FUNCTION public.fuehrungszeugnis_purge_cron_secret_ok(text) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.fuehrungszeugnis_purge_cron_secret_ok(text) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.fuehrungszeugnis_purge_cron_secret_ok(text) FROM authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.fuehrungszeugnis_purge_cron_secret_ok(text) TO service_role';
  END IF;
END $$;

-- 5. Täglicher Zeitplan 03:15 UTC. Nur wenn pg_cron und pg_net verfügbar sind.
--    Ohne Geheimnis im Vault sendet der Job nichts (WHERE EXISTS).
DO $outer$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron')
     OR NOT EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_net') THEN
    RAISE NOTICE 'pg_cron oder pg_net nicht verfügbar: kein Zeitplan angelegt. Schritt in GO-LIVE-ALEX.md Teil 3 nutzen.';
    RETURN;
  END IF;

  CREATE EXTENSION IF NOT EXISTS pg_cron;
  CREATE EXTENSION IF NOT EXISTS pg_net;

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'purge-fuehrungszeugnis-copies-daily') THEN
    PERFORM cron.unschedule('purge-fuehrungszeugnis-copies-daily');
  END IF;

  PERFORM cron.schedule(
    'purge-fuehrungszeugnis-copies-daily',
    '15 3 * * *',
    $job$
    SELECT net.http_post(
      url := 'https://luqwzcyhaevpvvxjggpf.supabase.co/functions/v1/purge-fuehrungszeugnis-copies',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx1cXd6Y3loYWV2cHZ2eGpnZ3BmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUyMzAzMzUsImV4cCI6MjA5MDgwNjMzNX0.i782HG9AHLsPFZbI6hHgiPs3_SLUOMoMxma7FMUXgxM',
        'x-purge-cron-secret', s.decrypted_secret
      ),
      body := '{"mode":"retention"}'::jsonb,
      timeout_milliseconds := 30000
    )
    FROM vault.decrypted_secrets s
    WHERE s.name = 'purge_fuehrungszeugnis_cron_secret';
    $job$
  );
END
$outer$;

-- ======================================================================
-- 20261216001000_matching_hard_filters_50km.sql
-- ======================================================================

-- #75: Suche zeigt nur passende Sitter in der Nähe.
-- Harte Filter in get_matching_sitters:
--   1. Der Sitter hat alle Bedarfe des Kindes als Kompetenz.
--      Hat das Kind keine Bedarfe, gilt der Filter nicht.
--   2. Entfernung zwischen den PLZ-Mittelpunkten (plz_geodata) ist höchstens
--      max_radius_km des Sitters und nie mehr als 50 km.
--   3. Ohne PLZ oder ohne Geodaten (Sitter oder Eltern) kein Treffer.
-- Entfernung wird auf ganze km gerundet zurückgegeben. Keine Adresse.
-- max_radius_km liegt ab jetzt zwischen 1 und 50 (CHECK).
-- Ersetzt nur die Funktion aus 20261216000600. Die gemergte Datei bleibt.
-- Signatur und Rückgabespalten bleiben gleich. radius_ok, skills_ok und
-- is_full_match sind für jede Zeile true, match_score ist 100. Das Frontend
-- zeigt keine Prozentwerte mehr.
-- Reihenfolge: wie bisher im Frontend (Erfahrung absteigend), dann kürzere
-- Entfernung. Das Ranking nach Praxis kommt mit einem eigenen Issue.
-- Idempotent: UPDATE nur auf Werte außerhalb 1 bis 50, CHECK nur wenn er
-- fehlt, CREATE OR REPLACE.

-- ---------------------------------------------------------------------------
-- max_radius_km: 1 bis 50
-- ---------------------------------------------------------------------------

UPDATE public.sitter_profiles
SET max_radius_km = 50
WHERE max_radius_km > 50;

UPDATE public.sitter_profiles
SET max_radius_km = 1
WHERE max_radius_km < 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'sitter_profiles_max_radius_km_range'
      AND conrelid = 'public.sitter_profiles'::regclass
  ) THEN
    ALTER TABLE public.sitter_profiles
      ADD CONSTRAINT sitter_profiles_max_radius_km_range
      CHECK (max_radius_km BETWEEN 1 AND 50);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Suche
-- ---------------------------------------------------------------------------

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
  max_search_km CONSTANT NUMERIC := 50;
  parent_lat NUMERIC;
  parent_lon NUMERIC;
  needs TEXT[];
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

-- ======================================================================
-- 20261216001100_matching_special_skills.sql
-- ======================================================================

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

-- ======================================================================
-- 20261216001200_nachweis_sightings.sql
-- ======================================================================

-- Nachweise einsehen (#77): Ausweis, Praxis, Ausbildung wie beim
-- Führungszeugnis (20261216000600). Ein Mensch sieht die Datei, setzt einen
-- Vermerk, danach wird die Datei über die Storage-API gelöscht
-- (Edge Function purge-fuehrungszeugnis-copies). Unbearbeitete Dateien
-- löscht dieselbe Function nach 7 Tagen (Entscheidung Alex 17.12.). Keine KI-Freigabe.
--
-- Gespeichert wird nur der Vermerk, nie die Datei:
--   Ausweis:    eingesehen am/von, Name stimmt mit Profil überein.
--               Keine Ausweisnummer, kein Geburtsdatum, kein Bild.
--   Praxis:     Tätigkeit, Bedarfe (care_need_type), von, bis oder laufend,
--               Art des Nachweises, eingesehen am/von. Mehrere pro Sitter.
--   Ausbildung: Abschluss (QUALIFICATION_OPTIONS), abgeschlossen/laufend,
--               eingesehen am/von.
--
-- Eingeloggte Eltern lesen nur die grobe View sitter_nachweise_public
-- (Bedarf, Jahre, eingesehen am). anon liest nichts.
-- Idempotent: IF NOT EXISTS, CREATE OR REPLACE, DROP ... IF EXISTS.
-- Löscht keine Zeilen und keine Dateien. Unbearbeitete alte Dateien löscht
-- die Edge Function frühestens 7 Tage nach dem Einspielen.

CREATE TABLE IF NOT EXISTS public.sitter_nachweis_sightings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
  document_id uuid REFERENCES public.sitter_documents(id) ON DELETE SET NULL,
  kind text NOT NULL,
  outcome text NOT NULL,
  reason text,
  viewed_at date NOT NULL DEFAULT CURRENT_DATE,
  recorded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Ausweis
  name_matches boolean,
  -- Praxis
  taetigkeit text,
  care_needs public.care_need_type[],
  started_on date,
  ended_on date,
  nachweis_art text,
  -- Ausbildung
  abschluss text,
  abschluss_status text,

  CONSTRAINT sitter_nachweis_sightings_kind
    CHECK (kind IN ('ausweis', 'praxis', 'ausbildung')),
  CONSTRAINT sitter_nachweis_sightings_outcome
    CHECK (outcome IN ('eingesehen', 'nicht_ausreichend')),
  CONSTRAINT sitter_nachweis_sightings_reason
    CHECK (
      (outcome = 'nicht_ausreichend' AND length(btrim(coalesce(reason, ''))) > 0)
      OR (outcome = 'eingesehen' AND reason IS NULL)
    ),
  CONSTRAINT sitter_nachweis_sightings_reason_length
    CHECK (reason IS NULL OR length(reason) <= 500),
  CONSTRAINT sitter_nachweis_sightings_viewed_not_future
    CHECK (viewed_at <= CURRENT_DATE),
  CONSTRAINT sitter_nachweis_sightings_taetigkeit
    CHECK (taetigkeit IS NULL OR taetigkeit IN (
      'integrationshilfe', 'schulbegleitung', 'fed', 'wohngruppe',
      'heilpaedagogische_kita', 'foerderschule', 'ambulante_pflege',
      'kurzzeitpflege', 'sonstiges'
    )),
  CONSTRAINT sitter_nachweis_sightings_nachweis_art
    CHECK (nachweis_art IS NULL OR nachweis_art IN (
      'arbeitszeugnis', 'arbeitsvertrag', 'traegerbescheinigung'
    )),
  CONSTRAINT sitter_nachweis_sightings_abschluss
    CHECK (abschluss IS NULL OR abschluss IN (
      'heilerziehungspflege', 'erzieher', 'pflegefachkraft', 'integrationshelfer',
      'sonderpaedagogik', 'heilpaedagogik', 'ergotherapie', 'logopaedie',
      'physiotherapie', 'fruehfoerderung', 'medizinstudent', 'paedagogikstudent',
      'assistent', 'sonstiges'
    )),
  CONSTRAINT sitter_nachweis_sightings_abschluss_status
    CHECK (abschluss_status IS NULL OR abschluss_status IN ('abgeschlossen', 'laufend')),
  -- Monat/Jahr: immer der Erste des Monats, nicht in der Zukunft.
  CONSTRAINT sitter_nachweis_sightings_months
    CHECK (
      (started_on IS NULL OR (extract(day FROM started_on) = 1 AND started_on <= CURRENT_DATE))
      AND (ended_on IS NULL OR (extract(day FROM ended_on) = 1 AND ended_on <= CURRENT_DATE))
      AND (ended_on IS NULL OR started_on IS NULL OR ended_on >= started_on)
    ),
  -- Jede Art hat nur ihre eigenen Felder.
  CONSTRAINT sitter_nachweis_sightings_ausweis_fields
    CHECK (
      kind <> 'ausweis'
      OR (
        taetigkeit IS NULL AND care_needs IS NULL AND started_on IS NULL
        AND ended_on IS NULL AND nachweis_art IS NULL
        AND abschluss IS NULL AND abschluss_status IS NULL
        AND (outcome <> 'eingesehen' OR name_matches IS NOT NULL)
      )
    ),
  CONSTRAINT sitter_nachweis_sightings_praxis_fields
    CHECK (
      kind <> 'praxis'
      OR (
        name_matches IS NULL AND abschluss IS NULL AND abschluss_status IS NULL
        AND (
          outcome <> 'eingesehen'
          OR (
            taetigkeit IS NOT NULL
            AND care_needs IS NOT NULL
            AND cardinality(care_needs) > 0
            AND started_on IS NOT NULL
            AND nachweis_art IS NOT NULL
          )
        )
      )
    ),
  CONSTRAINT sitter_nachweis_sightings_ausbildung_fields
    CHECK (
      kind <> 'ausbildung'
      OR (
        name_matches IS NULL AND taetigkeit IS NULL AND care_needs IS NULL
        AND started_on IS NULL AND ended_on IS NULL AND nachweis_art IS NULL
        AND (outcome <> 'eingesehen' OR (abschluss IS NOT NULL AND abschluss_status IS NOT NULL))
      )
    )
);

CREATE INDEX IF NOT EXISTS sitter_nachweis_sightings_sitter_idx
  ON public.sitter_nachweis_sightings (sitter_profile_id, kind);
CREATE INDEX IF NOT EXISTS sitter_nachweis_sightings_document_idx
  ON public.sitter_nachweis_sightings (document_id);

ALTER TABLE public.sitter_nachweis_sightings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.sitter_nachweis_sightings FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.sitter_nachweis_sightings FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.sitter_nachweis_sightings FROM authenticated';
    EXECUTE 'GRANT SELECT, INSERT ON TABLE public.sitter_nachweis_sightings TO authenticated';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- RLS: Admin liest und schreibt, Sitter liest nur eigene Vermerke.
-- Eltern haben keine Policy und lesen nur die View weiter unten.
-- Kein UPDATE, kein DELETE: ein Vermerk wird nicht geändert. Korrektur =
-- neuer Vermerk.
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "Admins can read nachweis sightings"
  ON public.sitter_nachweis_sightings;
CREATE POLICY "Admins can read nachweis sightings"
  ON public.sitter_nachweis_sightings
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Sitters can read own nachweis sightings"
  ON public.sitter_nachweis_sightings;
CREATE POLICY "Sitters can read own nachweis sightings"
  ON public.sitter_nachweis_sightings
  FOR SELECT
  TO authenticated
  USING (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()));

DROP POLICY IF EXISTS "Admins can insert nachweis sightings"
  ON public.sitter_nachweis_sightings;
CREATE POLICY "Admins can insert nachweis sightings"
  ON public.sitter_nachweis_sightings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin(auth.uid())
    AND recorded_by = auth.uid()
  );

-- ---------------------------------------------------------------------------
-- Art des Dokuments. Gleiche Regel wie nachweisKindForDocument in
-- supabase/functions/_shared/nachweise.ts.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.nachweis_kind_for_document(
  _document_type text,
  _education_label text,
  _file_path text
)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
  SELECT CASE
    WHEN position('fuehrungszeugnis' IN lower(coalesce(_document_type, '') || ' ' || coalesce(_education_label, '') || ' ' || coalesce(_file_path, ''))) > 0
      OR position('führungszeugnis' IN lower(coalesce(_document_type, '') || ' ' || coalesce(_education_label, '') || ' ' || coalesce(_file_path, ''))) > 0
      THEN 'fuehrungszeugnis'
    WHEN lower(btrim(coalesce(_document_type, ''))) = 'ausweis' THEN 'ausweis'
    WHEN lower(btrim(coalesce(_document_type, ''))) IN ('praxisnachweis', 'arbeitszeugnis') THEN 'praxis'
    WHEN lower(btrim(coalesce(_document_type, ''))) = 'qualification' THEN 'ausbildung'
    ELSE NULL
  END;
$$;

REVOKE ALL ON FUNCTION public.nachweis_kind_for_document(text, text, text) FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- Vermerk anlegen: Dokument gehört zum Sitter, passt zur Art, Datei ist noch
-- da. recorded_by kommt aus dem JWT. Jeder Vermerk landet in audit_logs,
-- ohne Bedarfe und ohne Grund.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.enforce_nachweis_sighting()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  doc public.sitter_documents%ROWTYPE;
  doc_kind text;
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

  IF doc.copy_purged_at IS NOT NULL THEN
    RAISE EXCEPTION 'Die Datei ist schon geloescht'
      USING ERRCODE = 'check_violation';
  END IF;

  doc_kind := public.nachweis_kind_for_document(doc.document_type, doc.education_label, doc.file_path);
  IF doc_kind IS DISTINCT FROM NEW.kind THEN
    RAISE EXCEPTION 'Dokument passt nicht zur Art des Nachweises'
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
        'kind', NEW.kind,
        'outcome', NEW.outcome,
        'sitter_profile_id', NEW.sitter_profile_id,
        'viewed_at', NEW.viewed_at
      )
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_nachweis_sighting
  ON public.sitter_nachweis_sightings;
CREATE TRIGGER trg_enforce_nachweis_sighting
  BEFORE INSERT ON public.sitter_nachweis_sightings
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_nachweis_sighting();

REVOKE ALL ON FUNCTION public.enforce_nachweis_sighting() FROM PUBLIC;

-- Die Dokument-Zeile bleibt als Beleg, auch wenn die Datei weg ist.
-- Ausnahme Konto-Loeschung (Art. 17 DSGVO, wie #87/#88 fuer das
-- Fuehrungszeugnis): Ist das Sitter-Profil schon weg, geht das Dokument per
-- ON DELETE CASCADE mit. Ein einzelnes Dokument mit Vermerk bleibt gesperrt,
-- solange das Profil steht.
CREATE OR REPLACE FUNCTION public.block_document_delete_after_nachweis_sighting()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.is_db_migration_actor() THEN
    RETURN OLD;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.sitter_profiles sp
    WHERE sp.id = OLD.sitter_profile_id
  ) THEN
    RETURN OLD;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.sitter_nachweis_sightings s
    WHERE s.document_id = OLD.id
  ) THEN
    RAISE EXCEPTION 'Ein Dokument mit Sichtvermerk darf nicht geloescht werden'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_block_document_delete_after_nachweis_sighting
  ON public.sitter_documents;
CREATE TRIGGER trg_block_document_delete_after_nachweis_sighting
  BEFORE DELETE ON public.sitter_documents
  FOR EACH ROW
  EXECUTE FUNCTION public.block_document_delete_after_nachweis_sighting();

REVOKE ALL ON FUNCTION public.block_document_delete_after_nachweis_sighting() FROM PUBLIC;

-- Ein Vermerk wird nicht geaendert und nicht einzeln geloescht, auch nicht
-- mit service_role. Korrektur = neuer Vermerk. Erlaubt sind nur
--   - DELETE, wenn das Sitter-Profil nicht mehr existiert (Konto geloescht),
--   - UPDATE, das nur document_id auf NULL setzt, weil das Dokument schon
--     weg ist (ON DELETE SET NULL),
--   - Datenbank-Rollen ohne JWT (is_db_migration_actor), also Migrationen,
--     SQL-Editor und ein spaeterer pg_cron-Job fuer die Loeschfrist (#70).
-- Gleiche Regel wie protect_fuehrungszeugnis_sighting (20261216001300, #87).
CREATE OR REPLACE FUNCTION public.protect_nachweis_sighting()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.is_db_migration_actor() THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.sitter_profiles sp
      WHERE sp.id = OLD.sitter_profile_id
    ) THEN
      RETURN OLD;
    END IF;

    RAISE EXCEPTION 'Ein Sichtvermerk darf nicht geloescht werden'
      USING ERRCODE = 'check_violation';
  END IF;

  -- UPDATE: nur ON DELETE SET NULL auf document_id, wenn das Dokument
  -- nicht mehr existiert. Alle anderen Spalten muessen gleich bleiben.
  IF NEW.document_id IS NULL
     AND OLD.document_id IS NOT NULL
     AND (to_jsonb(NEW) - 'document_id') = (to_jsonb(OLD) - 'document_id')
     AND NOT EXISTS (
       SELECT 1
       FROM public.sitter_documents d
       WHERE d.id = OLD.document_id
     )
  THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Ein Sichtvermerk darf nicht geaendert werden'
    USING ERRCODE = 'check_violation';
END;
$$;

REVOKE ALL ON FUNCTION public.protect_nachweis_sighting() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_protect_nachweis_sighting
  ON public.sitter_nachweis_sightings;
CREATE TRIGGER trg_protect_nachweis_sighting
  BEFORE UPDATE OR DELETE ON public.sitter_nachweis_sightings
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_nachweis_sighting();

-- ---------------------------------------------------------------------------
-- Zusammenfassung für eingeloggte Eltern. Grob, damit sich kein betreutes
-- Kind erkennen lässt (Art. 9 DSGVO, Gesundheitsdaten Dritter):
--   Ausweis:    eine Zeile pro Sitter, eingesehen am (zuletzt).
--   Ausbildung: Abschluss, Stand, eingesehen am.
--   Praxis:     eine Zeile pro Bedarf, Dauer in ganzen Jahren (Monate aller
--               Stellen zusammengezählt, Überschneidungen nur einmal),
--               eingesehen am (zuletzt). Keine einzelnen Stellen, keine
--               Monate, keine Tätigkeit.
-- Nur "eingesehen", Ausweis nur mit passendem Namen, keine gesperrten
-- Profile. Kein Zugriff für anon. Details bleiben in der Tabelle für Admin
-- und Sitter. Wer davon was sieht, klären #78/#79.
-- ---------------------------------------------------------------------------

DROP VIEW IF EXISTS public.sitter_nachweise_public;
CREATE VIEW public.sitter_nachweise_public
WITH (security_invoker = false) AS
WITH seen AS (
  SELECT s.*
  FROM public.sitter_nachweis_sightings s
  JOIN public.sitter_profiles sp ON sp.id = s.sitter_profile_id
  JOIN public.profiles p ON p.id = sp.profile_id
  WHERE s.outcome = 'eingesehen'
    AND (s.kind <> 'ausweis' OR s.name_matches IS TRUE)
    AND coalesce(p.is_blocked, false) = false
),
praxis_monate AS (
  SELECT DISTINCT
    s.sitter_profile_id,
    need AS care_need,
    m::date AS monat
  FROM seen s
  CROSS JOIN LATERAL unnest(s.care_needs) AS need
  CROSS JOIN LATERAL generate_series(
    s.started_on::timestamp,
    coalesce(s.ended_on, date_trunc('month', CURRENT_DATE)::date)::timestamp,
    interval '1 month'
  ) AS m
  WHERE s.kind = 'praxis'
),
praxis_seen AS (
  SELECT s.sitter_profile_id, need AS care_need, max(s.viewed_at) AS viewed_at
  FROM seen s
  CROSS JOIN LATERAL unnest(s.care_needs) AS need
  WHERE s.kind = 'praxis'
  GROUP BY 1, 2
)
SELECT
  s.sitter_profile_id,
  'ausweis'::text AS kind,
  NULL::public.care_need_type AS care_need,
  NULL::integer AS praxis_jahre,
  NULL::text AS abschluss,
  NULL::text AS abschluss_status,
  max(s.viewed_at) AS viewed_at
FROM seen s
WHERE s.kind = 'ausweis'
GROUP BY s.sitter_profile_id
UNION ALL
SELECT
  s.sitter_profile_id,
  'ausbildung'::text,
  NULL::public.care_need_type,
  NULL::integer,
  s.abschluss,
  s.abschluss_status,
  max(s.viewed_at)
FROM seen s
WHERE s.kind = 'ausbildung'
GROUP BY s.sitter_profile_id, s.abschluss, s.abschluss_status
UNION ALL
SELECT
  ps.sitter_profile_id,
  'praxis'::text,
  ps.care_need,
  (SELECT (count(*) / 12)::integer
   FROM praxis_monate pm
   WHERE pm.sitter_profile_id = ps.sitter_profile_id
     AND pm.care_need = ps.care_need),
  NULL::text,
  NULL::text,
  ps.viewed_at
FROM praxis_seen ps;

REVOKE ALL ON TABLE public.sitter_nachweise_public FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.sitter_nachweise_public FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.sitter_nachweise_public FROM authenticated';
    EXECUTE 'GRANT SELECT ON TABLE public.sitter_nachweise_public TO authenticated';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Übergangsfrist für die 7-Tage-Löschung. Ausweis, Praxis und Ausbildung
-- zählen erst seit dieser Migration als Nachweise, die gelöscht werden.
-- Alte Dateien bleiben deshalb bis 7 Tage nach dem Einspielen liegen
-- (Edge Function: Frist ab max(created_at, started_at)). Ein zweiter Lauf
-- der Migration ändert den Stichtag nicht. Nur der Service-Key liest das.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.nachweis_retention_cutover (
  id boolean PRIMARY KEY DEFAULT true,
  started_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nachweis_retention_cutover_single CHECK (id)
);

ALTER TABLE public.nachweis_retention_cutover ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.nachweis_retention_cutover FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.nachweis_retention_cutover FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.nachweis_retention_cutover FROM authenticated';
  END IF;
END $$;

INSERT INTO public.nachweis_retention_cutover (id) VALUES (true)
ON CONFLICT (id) DO NOTHING;

-- ======================================================================
-- 20261216001300_sitter_delete_with_sighting.sql
-- ======================================================================

-- #87: Ein Sitter mit Fuehrungszeugnis-Sichtvermerk laesst sich loeschen
-- (Art. 17 DSGVO).
--
-- Ursache: block_document_delete_after_sighting (20261216000600) sperrt das
-- Loeschen jeder sitter_documents-Zeile mit Sichtvermerk, auch wenn die
-- Zeile ueber ON DELETE CASCADE vom geloeschten sitter_profiles-Profil
-- mitgeht. Damit scheitert der ganze Loeschweg (Edge Function delete-user,
-- auth.users -> profiles -> sitter_profiles, delete-demo-data).
--
-- Neu:
-- 1. Der Dokument-Trigger laesst das Loeschen zu, wenn das Sitter-Profil
--    nicht mehr existiert. Das ist nur beim Loeschen des ganzen Kontos der
--    Fall. Ein einzelnes Dokument mit Vermerk bleibt gesperrt.
-- 2. Neuer Trigger auf fuehrungszeugnis_sightings: kein UPDATE, kein DELETE
--    einzelner Vermerke, auch nicht mit service_role. Erlaubt sind nur
--    - DELETE, wenn das Sitter-Profil nicht mehr existiert (Konto geloescht),
--    - UPDATE, das nur document_id auf NULL setzt, weil das Dokument schon
--      weg ist (ON DELETE SET NULL),
--    - Datenbank-Rollen ohne JWT (is_db_migration_actor), also Migrationen,
--      SQL-Editor und ein spaeterer pg_cron-Job fuer die Loeschfrist (#70).
--
-- Die Eintraege in audit_logs (metadata.sighting = true) bleiben stehen.
-- Sie tragen keinen Namen, nur IDs und Daten. Ihre Frist regelt #70.
-- Idempotent: CREATE OR REPLACE, DROP TRIGGER IF EXISTS. Loescht keine Zeilen.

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

  -- Konto-Loeschung: Das Profil ist schon weg, das Dokument geht per
  -- ON DELETE CASCADE mit. Ein einzelnes Dokument loescht so niemand,
  -- solange das Profil steht.
  IF NOT EXISTS (
    SELECT 1
    FROM public.sitter_profiles sp
    WHERE sp.id = OLD.sitter_profile_id
  ) THEN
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

REVOKE ALL ON FUNCTION public.block_document_delete_after_sighting() FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.protect_fuehrungszeugnis_sighting()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.is_db_migration_actor() THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.sitter_profiles sp
      WHERE sp.id = OLD.sitter_profile_id
    ) THEN
      RETURN OLD;
    END IF;

    RAISE EXCEPTION 'Ein Sichtvermerk darf nicht geloescht werden'
      USING ERRCODE = 'check_violation';
  END IF;

  -- UPDATE: nur ON DELETE SET NULL auf document_id, wenn das Dokument
  -- nicht mehr existiert. Alle anderen Spalten muessen gleich bleiben.
  IF NEW.document_id IS NULL
     AND OLD.document_id IS NOT NULL
     AND (to_jsonb(NEW) - 'document_id') = (to_jsonb(OLD) - 'document_id')
     AND NOT EXISTS (
       SELECT 1
       FROM public.sitter_documents d
       WHERE d.id = OLD.document_id
     )
  THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Ein Sichtvermerk darf nicht geaendert werden'
    USING ERRCODE = 'check_violation';
END;
$$;

REVOKE ALL ON FUNCTION public.protect_fuehrungszeugnis_sighting() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_protect_fuehrungszeugnis_sighting
  ON public.fuehrungszeugnis_sightings;
CREATE TRIGGER trg_protect_fuehrungszeugnis_sighting
  BEFORE UPDATE OR DELETE ON public.fuehrungszeugnis_sightings
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_fuehrungszeugnis_sighting();

-- ======================================================================
-- 20261216001400_nachweis_haken.sql
-- ======================================================================

-- Haken nur mit Ausweis, Führungszeugnis und Praxis eingesehen (#79).
-- Baut auf 20261216000600 (fuehrungszeugnis_sightings) und 20261216001200
-- (sitter_nachweis_sightings, #77) auf.
--
-- Die öffentliche Sitter-Seite /fachkraft/:id ist auch ohne Login offen.
-- Die View sitter_nachweise_public ist absichtlich nur für eingeloggte
-- Nutzer und bleibt so. Diese Funktion gibt pro Sitter nur heraus:
--   haken                       ja/nein
--   ausweis_viewed_at           Datum (Ausweis eingesehen, Name passt)
--   fuehrungszeugnis_viewed_at  Datum (Führungszeugnis aktuell, gültig bis >= heute)
--   praxis_viewed_at            Datum (letzter Praxisnachweis eingesehen)
-- Keine Bedarfe, keine Jahre, keine Tätigkeit, kein Abschluss, kein Grund.
-- Daraus lässt sich kein betreutes Kind erkennen. Das Datum für das
-- Führungszeugnis ist schon heute über sitter_verification_effective für anon
-- lesbar.
--
-- Gesperrte Profile: alles leer, kein Haken.
-- Der Haken gibt keine Ranking-Punkte (sitter_verification_ranking_points
-- bleibt unverändert).
-- Idempotent: CREATE OR REPLACE. Ändert keine Tabelle und keine View.

CREATE OR REPLACE FUNCTION public.sitter_nachweis_haken(_sitter_profile_ids uuid[])
RETURNS TABLE (
  sitter_profile_id uuid,
  haken boolean,
  ausweis_viewed_at date,
  fuehrungszeugnis_viewed_at date,
  praxis_viewed_at date
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF _sitter_profile_ids IS NULL THEN
    RETURN;
  END IF;

  -- Eine Suchseite braucht nicht mehr. Schützt vor sehr großen Abfragen.
  IF cardinality(_sitter_profile_ids) > 200 THEN
    RAISE EXCEPTION 'Höchstens 200 Sitter pro Abfrage'
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  RETURN QUERY
  WITH sitter AS (
    SELECT sp.id
    FROM public.sitter_profiles sp
    JOIN public.profiles p ON p.id = sp.profile_id
    WHERE sp.id = ANY (_sitter_profile_ids)
      AND coalesce(p.is_blocked, false) = false
  ),
  dates AS (
    SELECT
      s.id,
      (
        SELECT max(n.viewed_at)
        FROM public.sitter_nachweis_sightings n
        WHERE n.sitter_profile_id = s.id
          AND n.kind = 'ausweis'
          AND n.outcome = 'eingesehen'
          AND n.name_matches IS TRUE
      ) AS ausweis,
      (
        SELECT max(f.viewed_at)
        FROM public.fuehrungszeugnis_sightings f
        WHERE f.sitter_profile_id = s.id
          AND f.valid_until >= CURRENT_DATE
      ) AS fuehrungszeugnis,
      (
        SELECT max(n.viewed_at)
        FROM public.sitter_nachweis_sightings n
        WHERE n.sitter_profile_id = s.id
          AND n.kind = 'praxis'
          AND n.outcome = 'eingesehen'
      ) AS praxis
    FROM sitter s
  )
  SELECT
    d.id,
    (d.ausweis IS NOT NULL AND d.fuehrungszeugnis IS NOT NULL AND d.praxis IS NOT NULL),
    d.ausweis,
    d.fuehrungszeugnis,
    d.praxis
  FROM dates d;
END;
$$;

REVOKE ALL ON FUNCTION public.sitter_nachweis_haken(uuid[]) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.sitter_nachweis_haken(uuid[]) FROM anon';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.sitter_nachweis_haken(uuid[]) TO anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.sitter_nachweis_haken(uuid[]) FROM authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.sitter_nachweis_haken(uuid[]) TO authenticated';
  END IF;
END $$;

COMMIT;
