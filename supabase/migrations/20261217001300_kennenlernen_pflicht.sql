-- #81: Kennenlernen vor dem ersten Einsatz ist Pflicht und unbezahlt (Entscheidung Alex 16.12.2026).
--
-- Ablauf:
--   1. Familie schlägt einen Termin vor (kennenlernen_anfragen).
--   2. Die andere Seite nimmt an oder schlägt einen anderen Termin vor (kennenlernen_antworten).
--      Beide Seiten können absagen. Nach einer Absage kann die Familie neu anfragen.
--   3. Nach dem Termin sagt jede Seite getrennt Ja oder Nein (kennenlernen_passt).
--   4. Erst wenn beide Ja sagen, darf die Familie einen Einsatz anlegen (Policy auf bookings).
-- Ein Kennenlernen pro Paar aus Familie und Sitter. Keine Ausnahme "Wir kennen uns schon".
-- Daten: nur Termin, Status und das Ja oder Nein. Kein Freitext, nichts über das Kind.
--
-- Die Tabelle ist für App-Rollen weder lesbar noch schreibbar. Alles läuft über
-- SECURITY DEFINER-Funktionen mit festem search_path. So sieht keine Seite das
-- Ja oder Nein der anderen, nur das gemeinsame Ergebnis.
-- Wiederholbar: IF NOT EXISTS, CREATE OR REPLACE, DROP POLICY IF EXISTS.

CREATE TABLE IF NOT EXISTS public.kennenlernen (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Wird ein Konto gelöscht, verschwinden auch seine Kennenlernen.
  parent_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
  termin timestamptz NOT NULL,
  vorgeschlagen_von text NOT NULL,
  status text NOT NULL DEFAULT 'angefragt',
  eltern_passt boolean,
  sitter_passt boolean,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT kennenlernen_ein_paar UNIQUE (parent_id, sitter_profile_id),
  CONSTRAINT kennenlernen_von CHECK (vorgeschlagen_von IN ('eltern', 'sitter')),
  CONSTRAINT kennenlernen_status CHECK (status IN ('angefragt', 'vereinbart', 'abgesagt'))
);

ALTER TABLE public.kennenlernen ENABLE ROW LEVEL SECURITY;
-- Keine Policies: App-Rollen haben keinen direkten Zugriff.
REVOKE ALL ON TABLE public.kennenlernen FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.kennenlernen FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.kennenlernen FROM authenticated';
  END IF;
END
$$;

-- Seite des Aufrufers in einem Kennenlernen: 'eltern', 'sitter' oder NULL.
CREATE OR REPLACE FUNCTION public.kennenlernen_seite(_parent_id uuid, _sitter_profile_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN NULL
    WHEN _parent_id = auth.uid() THEN 'eltern'
    WHEN EXISTS (
      SELECT 1 FROM public.sitter_profiles sp
      JOIN public.profiles p ON p.id = sp.profile_id
      WHERE sp.id = _sitter_profile_id AND p.user_id = auth.uid()
    ) THEN 'sitter'
    ELSE NULL
  END
$$;

-- Familie und Sitter haben sich kennengelernt und beide haben Ja gesagt.
CREATE OR REPLACE FUNCTION public.kennenlernen_frei(_parent_id uuid, _sitter_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.kennenlernen k
    WHERE k.parent_id = _parent_id
      AND k.sitter_profile_id = _sitter_profile_id
      AND k.status = 'vereinbart'
      AND k.eltern_passt IS TRUE
      AND k.sitter_passt IS TRUE
      -- Nur die beiden Beteiligten (oder Server ohne Login) dürfen fragen.
      AND (auth.uid() IS NULL OR public.kennenlernen_seite(_parent_id, _sitter_profile_id) IS NOT NULL)
  )
$$;

-- Familie schlägt einen Termin vor. Nach einer Absage darf sie neu anfragen.
CREATE OR REPLACE FUNCTION public.kennenlernen_anfragen(_sitter_profile_id uuid, _termin timestamptz)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_id uuid;
  v_status text;
  v_passt_eltern boolean;
  v_passt_sitter boolean;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'eltern'::public.app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.sitter_profiles WHERE id = _sitter_profile_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF _termin IS NULL OR _termin <= now() THEN
    RAISE EXCEPTION 'Termin must be in the future';
  END IF;

  SELECT id, status, eltern_passt, sitter_passt
    INTO v_id, v_status, v_passt_eltern, v_passt_sitter
  FROM public.kennenlernen
  WHERE parent_id = auth.uid() AND sitter_profile_id = _sitter_profile_id
  FOR UPDATE;

  IF v_id IS NULL THEN
    INSERT INTO public.kennenlernen (parent_id, sitter_profile_id, termin, vorgeschlagen_von, status)
    VALUES (auth.uid(), _sitter_profile_id, _termin, 'eltern', 'angefragt')
    RETURNING id INTO v_id;
    RETURN v_id;
  END IF;

  -- Nach einem Nein oder wenn schon vereinbart: kein neues Kennenlernen.
  IF v_status <> 'abgesagt' OR v_passt_eltern IS NOT NULL OR v_passt_sitter IS NOT NULL THEN
    RAISE EXCEPTION 'Kennenlernen already exists';
  END IF;

  UPDATE public.kennenlernen
  SET termin = _termin, vorgeschlagen_von = 'eltern', status = 'angefragt', updated_at = now()
  WHERE id = v_id;
  RETURN v_id;
END;
$$;

-- Antwort auf einen Vorschlag: annehmen, anderen Termin vorschlagen oder absagen.
CREATE OR REPLACE FUNCTION public.kennenlernen_antworten(_id uuid, _aktion text, _termin timestamptz DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  k public.kennenlernen%ROWTYPE;
  v_seite text;
BEGIN
  SELECT * INTO k FROM public.kennenlernen WHERE id = _id FOR UPDATE;
  IF k.id IS NULL THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  v_seite := public.kennenlernen_seite(k.parent_id, k.sitter_profile_id);
  IF v_seite IS NULL THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF _aktion = 'absagen' THEN
    -- Absagen geht nur vor dem Ja oder Nein.
    IF k.status = 'abgesagt' OR k.eltern_passt IS NOT NULL OR k.sitter_passt IS NOT NULL THEN
      RAISE EXCEPTION 'Not possible';
    END IF;
    UPDATE public.kennenlernen SET status = 'abgesagt', updated_at = now() WHERE id = _id;
    RETURN;
  END IF;

  IF k.status <> 'angefragt' THEN
    RAISE EXCEPTION 'Not possible';
  END IF;
  -- Antworten darf nur die Seite, die den Termin nicht vorgeschlagen hat.
  IF v_seite = k.vorgeschlagen_von THEN
    RAISE EXCEPTION 'Not possible';
  END IF;

  IF _aktion = 'annehmen' THEN
    IF k.termin <= now() THEN
      RAISE EXCEPTION 'Termin must be in the future';
    END IF;
    UPDATE public.kennenlernen SET status = 'vereinbart', updated_at = now() WHERE id = _id;
  ELSIF _aktion = 'anderer_termin' THEN
    IF _termin IS NULL OR _termin <= now() THEN
      RAISE EXCEPTION 'Termin must be in the future';
    END IF;
    UPDATE public.kennenlernen
    SET termin = _termin, vorgeschlagen_von = v_seite, updated_at = now()
    WHERE id = _id;
  ELSE
    RAISE EXCEPTION 'Unknown action';
  END IF;
END;
$$;

-- Nach dem Termin: "Passt es?" Jede Seite einmal, ohne Begründung.
CREATE OR REPLACE FUNCTION public.kennenlernen_passt(_id uuid, _passt boolean)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  k public.kennenlernen%ROWTYPE;
  v_seite text;
BEGIN
  IF _passt IS NULL THEN
    RAISE EXCEPTION 'Answer required';
  END IF;
  SELECT * INTO k FROM public.kennenlernen WHERE id = _id FOR UPDATE;
  IF k.id IS NULL THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  v_seite := public.kennenlernen_seite(k.parent_id, k.sitter_profile_id);
  IF v_seite IS NULL THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF k.status <> 'vereinbart' OR k.termin > now() THEN
    RAISE EXCEPTION 'Not possible';
  END IF;

  IF v_seite = 'eltern' THEN
    IF k.eltern_passt IS NOT NULL THEN
      RAISE EXCEPTION 'Already answered';
    END IF;
    UPDATE public.kennenlernen SET eltern_passt = _passt, updated_at = now() WHERE id = _id;
  ELSE
    IF k.sitter_passt IS NOT NULL THEN
      RAISE EXCEPTION 'Already answered';
    END IF;
    UPDATE public.kennenlernen SET sitter_passt = _passt, updated_at = now() WHERE id = _id;
  END IF;
END;
$$;

-- Eigene Kennenlernen lesen. Die Antwort der anderen Seite bleibt verborgen,
-- sichtbar ist nur das gemeinsame Ergebnis: offen, passt oder passt_nicht.
CREATE OR REPLACE FUNCTION public.meine_kennenlernen()
RETURNS TABLE (
  id uuid,
  parent_id uuid,
  sitter_profile_id uuid,
  termin timestamptz,
  vorgeschlagen_von text,
  status text,
  meine_seite text,
  meine_antwort boolean,
  ergebnis text,
  gegenueber_name text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    k.id, k.parent_id, k.sitter_profile_id, k.termin, k.vorgeschlagen_von, k.status,
    s.seite,
    CASE WHEN s.seite = 'eltern' THEN k.eltern_passt ELSE k.sitter_passt END,
    CASE
      WHEN k.eltern_passt IS FALSE OR k.sitter_passt IS FALSE THEN 'passt_nicht'
      WHEN k.eltern_passt IS TRUE AND k.sitter_passt IS TRUE THEN 'passt'
      ELSE 'offen'
    END,
    -- Nur der Name der anderen Seite, wie bei Buchungen. Keine weiteren Profildaten.
    CASE WHEN s.seite = 'eltern' THEN sitter_p.full_name ELSE eltern_p.full_name END
  FROM public.kennenlernen k
  CROSS JOIN LATERAL (SELECT public.kennenlernen_seite(k.parent_id, k.sitter_profile_id) AS seite) s
  LEFT JOIN public.sitter_profiles sp ON sp.id = k.sitter_profile_id
  LEFT JOIN public.profiles sitter_p ON sitter_p.id = sp.profile_id
  LEFT JOIN public.profiles eltern_p ON eltern_p.user_id = k.parent_id
  WHERE s.seite IS NOT NULL
  ORDER BY k.termin DESC
$$;

-- Rechte: nur angemeldete Personen, Prüfung in den Funktionen.
REVOKE ALL ON FUNCTION public.kennenlernen_seite(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.kennenlernen_frei(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.kennenlernen_anfragen(uuid, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.kennenlernen_antworten(uuid, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.kennenlernen_passt(uuid, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.meine_kennenlernen() FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.kennenlernen_seite(uuid, uuid) FROM anon';
    EXECUTE 'REVOKE ALL ON FUNCTION public.kennenlernen_frei(uuid, uuid) FROM anon';
    EXECUTE 'REVOKE ALL ON FUNCTION public.kennenlernen_anfragen(uuid, timestamptz) FROM anon';
    EXECUTE 'REVOKE ALL ON FUNCTION public.kennenlernen_antworten(uuid, text, timestamptz) FROM anon';
    EXECUTE 'REVOKE ALL ON FUNCTION public.kennenlernen_passt(uuid, boolean) FROM anon';
    EXECUTE 'REVOKE ALL ON FUNCTION public.meine_kennenlernen() FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    -- kennenlernen_frei steckt in der bookings-Policy und muss für authenticated ausführbar sein.
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.kennenlernen_frei(uuid, uuid) TO authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.kennenlernen_anfragen(uuid, timestamptz) TO authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.kennenlernen_antworten(uuid, text, timestamptz) TO authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.kennenlernen_passt(uuid, boolean) TO authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.meine_kennenlernen() TO authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    -- Server und Test-Fixtures (e2e) dürfen lesen, ändern und löschen, nicht anlegen.
    EXECUTE 'GRANT SELECT, UPDATE, DELETE ON TABLE public.kennenlernen TO service_role';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.kennenlernen_frei(uuid, uuid) TO service_role';
  END IF;
END
$$;

-- Einsatz anlegen nur nach beidseitigem Ja (zusätzlich zu Rolle eltern aus #119).
DROP POLICY IF EXISTS "Parents can create bookings" ON public.bookings;
CREATE POLICY "Parents can create bookings" ON public.bookings FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = parent_id
    AND public.has_role(auth.uid(), 'eltern'::public.app_role)
    AND public.kennenlernen_frei(parent_id, sitter_profile_id)
  );
