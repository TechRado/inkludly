-- KI-Vorschlag serverseitig annehmen.
-- Sitter duerfen ai_skill_suggestions nicht mehr selbst anlegen.
-- accept_ai_skill_suggestion setzt is_ai_verified nur fuer den eigenen,
-- noch offenen Vorschlag.
--
-- Ausnahme zum Trigger aus 20261216000100 und 20261216000200:
-- Die Funktion legt eine Zeile in ai_skill_accept_ticket an (Tabelle ohne
-- Grants und ohne Policy, Clients koennen sie nicht beschreiben) und setzt
-- das transaktionslokale GUC inkludly.accept_ai_skill. Beide Trigger lassen
-- is_ai_verified = true nur zu, wenn GUC und Ticket zusammenpassen.
-- set_config allein reicht nicht: ohne Ticket bleibt der Flag false.
-- Das GUC ist keine RPC. Clients koennen es ueber die API nicht setzen,
-- und selbst ein gesetztes GUC ohne Ticket wird ignoriert.
--
-- Idempotent. Aendert keine gemergten Migrationsdateien.

CREATE TABLE IF NOT EXISTS public.ai_skill_accept_ticket (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sitter_profile_id uuid NOT NULL,
  care_need_type public.care_need_type NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ai_skill_accept_ticket ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ai_skill_accept_ticket FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.ai_skill_accept_ticket FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.ai_skill_accept_ticket FROM authenticated';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.ai_skill_accept_authorized(
  _sitter_profile_id uuid,
  _care_need_type public.care_need_type
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT current_setting('inkludly.accept_ai_skill', true) = '1'
     AND EXISTS (
       SELECT 1
       FROM public.ai_skill_accept_ticket t
       WHERE t.sitter_profile_id = _sitter_profile_id
         AND t.care_need_type = _care_need_type
     );
$$;

-- Trigger aus 20261216000100, plus die Annahme-Ausnahme.
CREATE OR REPLACE FUNCTION public.protect_sitter_competency_ai_flag()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.is_trusted_db_actor()
     OR public.ai_skill_accept_authorized(NEW.sitter_profile_id, NEW.care_need_type)
  THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.is_ai_verified := false;
    RETURN NEW;
  END IF;

  NEW.is_ai_verified := OLD.is_ai_verified;

  IF NEW.sitter_profile_id IS DISTINCT FROM OLD.sitter_profile_id
     OR NEW.id IS DISTINCT FROM OLD.id
  THEN
    RAISE EXCEPTION 'sitter_profile_id einer Kompetenz ist unveraenderlich'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

-- Trigger aus 20261216000200, plus dieselbe Ausnahme.
CREATE OR REPLACE FUNCTION public.block_function_competency_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.is_db_migration_actor() THEN
    RETURN NEW;
  END IF;

  IF public.ai_skill_accept_authorized(NEW.sitter_profile_id, NEW.care_need_type) THEN
    RETURN NEW;
  END IF;

  IF coalesce(NEW.is_ai_verified, false) IS NOT TRUE THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.is_ai_verified IS TRUE THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NOT NULL AND public.is_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;

  NEW.is_ai_verified := false;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_ai_skill_suggestion(_suggestion_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  sug public.ai_skill_suggestions%ROWTYPE;
  owner_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Nicht angemeldet'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO sug
  FROM public.ai_skill_suggestions
  WHERE id = _suggestion_id
  FOR UPDATE;

  IF NOT FOUND OR sug.accepted THEN
    RAISE EXCEPTION 'Vorschlag kann nicht angenommen werden'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.user_id INTO owner_id
  FROM public.sitter_profiles sp
  JOIN public.profiles p ON p.id = sp.profile_id
  WHERE sp.id = sug.sitter_profile_id;

  IF owner_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Vorschlag kann nicht angenommen werden'
      USING ERRCODE = '42501';
  END IF;

  IF sug.source_document_id IS NULL THEN
    RAISE EXCEPTION 'Vorschlag kann nicht angenommen werden'
      USING ERRCODE = '42501';
  END IF;

  -- Das Dokument muss demselben Sitter gehoeren und serverseitig geprueft sein
  -- (Edge Function: ai_checked, Admin: validated). pending und rejected nicht.
  IF NOT EXISTS (
    SELECT 1
    FROM public.sitter_documents d
    WHERE d.id = sug.source_document_id
      AND d.sitter_profile_id = sug.sitter_profile_id
      AND d.validation_status::text IN ('ai_checked', 'validated')
  ) THEN
    RAISE EXCEPTION 'Vorschlag kann nicht angenommen werden'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.ai_skill_accept_ticket (sitter_profile_id, care_need_type)
  VALUES (sug.sitter_profile_id, sug.care_need_type);

  PERFORM set_config('inkludly.accept_ai_skill', '1', true);

  INSERT INTO public.sitter_care_competencies (sitter_profile_id, care_need_type, is_ai_verified)
  VALUES (sug.sitter_profile_id, sug.care_need_type, true)
  ON CONFLICT (sitter_profile_id, care_need_type)
  DO UPDATE SET is_ai_verified = true;

  UPDATE public.ai_skill_suggestions
  SET accepted = true
  WHERE id = sug.id
    AND accepted = false;

  DELETE FROM public.ai_skill_accept_ticket
  WHERE sitter_profile_id = sug.sitter_profile_id
    AND care_need_type = sug.care_need_type;

  PERFORM set_config('inkludly.accept_ai_skill', '', true);
END;
$$;

DROP POLICY IF EXISTS "Authenticated users can insert suggestions" ON public.ai_skill_suggestions;

-- Update aller Spalten wuerde care_need_type vor dem Annehmen austauschbar machen.
DROP POLICY IF EXISTS "Sitters can update own suggestions" ON public.ai_skill_suggestions;

REVOKE UPDATE ON TABLE public.ai_skill_suggestions FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE UPDATE ON TABLE public.ai_skill_suggestions FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE UPDATE ON TABLE public.ai_skill_suggestions FROM authenticated';
  END IF;
END $$;

-- Offene Vorschlaege ohne Dokument koennen nicht belegt werden.
DELETE FROM public.ai_skill_suggestions
WHERE accepted = false
  AND source_document_id IS NULL;

REVOKE ALL ON FUNCTION public.ai_skill_accept_authorized(uuid, public.care_need_type) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.accept_ai_skill_suggestion(uuid) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.ai_skill_accept_authorized(uuid, public.care_need_type) FROM anon';
    EXECUTE 'REVOKE ALL ON FUNCTION public.accept_ai_skill_suggestion(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.ai_skill_accept_authorized(uuid, public.care_need_type) FROM authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.accept_ai_skill_suggestion(uuid) TO authenticated';
  END IF;
END $$;
