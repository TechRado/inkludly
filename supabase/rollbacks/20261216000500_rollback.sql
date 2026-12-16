-- Rollback fuer 20261216000500_accept_ai_skill_suggestion.sql.
-- Stellt die Trigger-Funktionen aus 20261216000100 und 20261216000200 wieder her
-- und die Insert-Policy fuer ai_skill_suggestions.
-- Im SQL-Editor ausfuehren. Gemergt heisst nicht, dass dieser Rollback live ist.

CREATE OR REPLACE FUNCTION public.protect_sitter_competency_ai_flag()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.is_trusted_db_actor() THEN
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

DROP FUNCTION IF EXISTS public.accept_ai_skill_suggestion(uuid);
DROP FUNCTION IF EXISTS public.ai_skill_accept_authorized(uuid, public.care_need_type);

DROP TABLE IF EXISTS public.ai_skill_accept_ticket;

DROP POLICY IF EXISTS "Authenticated users can insert suggestions" ON public.ai_skill_suggestions;
CREATE POLICY "Authenticated users can insert suggestions"
  ON public.ai_skill_suggestions
  FOR INSERT
  WITH CHECK (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()));

DROP POLICY IF EXISTS "Sitters can update own suggestions" ON public.ai_skill_suggestions;
CREATE POLICY "Sitters can update own suggestions"
  ON public.ai_skill_suggestions
  FOR UPDATE
  USING (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()));

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'GRANT UPDATE ON TABLE public.ai_skill_suggestions TO authenticated';
  END IF;
END $$;
