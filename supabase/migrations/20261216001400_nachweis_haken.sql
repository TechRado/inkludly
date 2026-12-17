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
