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
