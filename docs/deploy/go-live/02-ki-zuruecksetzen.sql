-- Datei 02. KI-Vorprüfung zurücksetzen.
-- Direkt nach Datei 01, in derselben ruhigen Stunde, und nur nach Freigabe.
-- Die Datei unter supabase/migrations bleibt unverändert.
-- BEGIN und COMMIT: entweder gilt die ganze Datei, oder nichts.
-- Diese Datei ändert bestehende Zeilen. Lovable kann eine oder mehrere Rückfragen zeigen. Jede nur bestätigen, wenn sie diese Datei zeigt.
-- Bei einer Fehlermeldung: STOPP. Nicht noch einmal auf Ausführen klicken.

BEGIN;

-- K4/H4/H9: undo automatic AI verification and stop the old
-- verify-certificate function from putting it back.
--
-- The trigger blocks service_role (the edge function) and ordinary users
-- from setting a verified state. Admins may set manual_approved / is_verified
-- only when a sitter_verifications row is already admin_confirmed.
-- Migrations and the SQL editor (no JWT, postgres / supabase_admin) may
-- still reset or restore rows, so this file and the rollback both run.
-- It does not matter whether this migration or the new function is deployed
-- first: the old function can no longer verify a profile.
--
-- Before any reset, affected rows are copied to
-- public.verification_reset_backup_20261216.
-- Idempotent: a second run inserts nothing and updates nothing.

-- ---------------------------------------------------------------------------
-- Backup (admin and service_role may read; nobody else)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.verification_reset_backup_20261216 (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name text NOT NULL,
  row_id uuid NOT NULL,
  old_status text,
  old_is_verified boolean,
  backed_up_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT verification_reset_backup_20261216_row_key UNIQUE (table_name, row_id)
);

ALTER TABLE public.verification_reset_backup_20261216 ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.verification_reset_backup_20261216 FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.verification_reset_backup_20261216 FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.verification_reset_backup_20261216 FROM authenticated';
    EXECUTE 'GRANT SELECT ON TABLE public.verification_reset_backup_20261216 TO authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT SELECT ON TABLE public.verification_reset_backup_20261216 TO service_role';
  END IF;
END $$;

DROP POLICY IF EXISTS "Admins can read verification reset backup"
  ON public.verification_reset_backup_20261216;

CREATE POLICY "Admins can read verification reset backup"
  ON public.verification_reset_backup_20261216
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------------
-- Actor check and triggers. search_path starts at pg_catalog.
-- auth.* and public.* are schema-qualified.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_db_migration_actor()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  jwt_role text := '';
  claims text;
BEGIN
  BEGIN
    jwt_role := coalesce(auth.role(), '');
  EXCEPTION WHEN OTHERS THEN
    jwt_role := '';
  END;

  IF jwt_role = '' THEN
    jwt_role := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  END IF;

  IF jwt_role = '' THEN
    claims := nullif(current_setting('request.jwt.claims', true), '');
    IF claims IS NOT NULL THEN
      BEGIN
        jwt_role := coalesce(claims::jsonb ->> 'role', '');
      EXCEPTION WHEN OTHERS THEN
        jwt_role := '';
      END;
    END IF;
  END IF;

  -- Any JWT, including service_role, is an API caller, not a migration.
  IF jwt_role <> '' THEN
    RETURN false;
  END IF;

  RETURN session_user IN ('postgres', 'supabase_admin', 'supabase_auth_admin');
END;
$$;

CREATE OR REPLACE FUNCTION public.block_function_profile_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  becoming_verified boolean;
BEGIN
  IF public.is_db_migration_actor() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    becoming_verified :=
      coalesce(NEW.is_verified, false)
      OR NEW.verification_status IN ('ai_pre_verified', 'manual_approved');
  ELSE
    becoming_verified :=
      (coalesce(NEW.is_verified, false) AND NEW.is_verified IS DISTINCT FROM OLD.is_verified)
      OR (
        NEW.verification_status IS DISTINCT FROM OLD.verification_status
        AND NEW.verification_status IN ('ai_pre_verified', 'manual_approved')
      );
  END IF;

  IF NOT becoming_verified THEN
    RETURN NEW;
  END IF;

  -- The edge function uses service_role and has no auth.uid(). Only an admin
  -- JWT may verify, and only after the confirmation row exists.
  IF auth.uid() IS NOT NULL
     AND public.is_admin(auth.uid())
     AND NEW.verification_status IS DISTINCT FROM 'ai_pre_verified'
     AND EXISTS (
       SELECT 1
       FROM public.sitter_verifications v
       WHERE v.sitter_profile_id = NEW.id
         AND v.status = 'admin_confirmed'
     )
  THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Verifizierung ist nur nach Admin-Bestaetigung moeglich'
    USING ERRCODE = 'check_violation';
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

  -- Old function and the sitter profile save both try to set the flag.
  -- Drop it instead of failing the whole competency write.
  NEW.is_ai_verified := false;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.block_function_document_validation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.is_db_migration_actor() THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NOT NULL AND public.is_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;

  IF NEW.validation_status = 'validated'::public.document_status
     AND (TG_OP = 'INSERT' OR NEW.validation_status IS DISTINCT FROM OLD.validation_status)
  THEN
    RAISE EXCEPTION 'Dokumentstatus validated ist nur fuer Admins moeglich'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_block_function_profile_verification ON public.sitter_profiles;
CREATE TRIGGER trg_block_function_profile_verification
  BEFORE INSERT OR UPDATE ON public.sitter_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.block_function_profile_verification();

DROP TRIGGER IF EXISTS trg_block_function_competency_verification ON public.sitter_care_competencies;
CREATE TRIGGER trg_block_function_competency_verification
  BEFORE INSERT OR UPDATE ON public.sitter_care_competencies
  FOR EACH ROW
  EXECUTE FUNCTION public.block_function_competency_verification();

DROP TRIGGER IF EXISTS trg_block_function_document_validation ON public.sitter_documents;
CREATE TRIGGER trg_block_function_document_validation
  BEFORE INSERT OR UPDATE ON public.sitter_documents
  FOR EACH ROW
  EXECUTE FUNCTION public.block_function_document_validation();

DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.is_db_migration_actor()',
    'public.block_function_profile_verification()',
    'public.block_function_competency_verification()',
    'public.block_function_document_validation()'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', fn);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', fn);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', fn);
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- Backup, then reset. Trigger above allows this session (no JWT).
-- ---------------------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'sitter_profiles'
      AND column_name = 'verification_status'
  ) AND EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'sitter_profiles'
      AND column_name = 'is_verified'
  ) THEN
    INSERT INTO public.verification_reset_backup_20261216
      (table_name, row_id, old_status, old_is_verified)
    SELECT 'sitter_profiles', id, verification_status, is_verified
    FROM public.sitter_profiles
    WHERE verification_status = 'ai_pre_verified'
    ON CONFLICT (table_name, row_id) DO NOTHING;

    UPDATE public.sitter_profiles
    SET
      is_verified = false,
      verification_status = 'pending'
    WHERE verification_status = 'ai_pre_verified';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'sitter_documents'
      AND column_name = 'education_label'
  ) THEN
    INSERT INTO public.verification_reset_backup_20261216
      (table_name, row_id, old_status)
    SELECT 'sitter_documents', id, validation_status::text
    FROM public.sitter_documents
    WHERE validation_status = 'ai_checked'
      AND (
        document_type ILIKE '%fuehrungszeugnis%'
        OR document_type ILIKE '%führungszeugnis%'
        OR coalesce(education_label, '') ILIKE '%fuehrungszeugnis%'
        OR coalesce(education_label, '') ILIKE '%führungszeugnis%'
      )
    ON CONFLICT (table_name, row_id) DO NOTHING;

    UPDATE public.sitter_documents
    SET validation_status = 'pending'
    WHERE validation_status = 'ai_checked'
      AND (
        document_type ILIKE '%fuehrungszeugnis%'
        OR document_type ILIKE '%führungszeugnis%'
        OR coalesce(education_label, '') ILIKE '%fuehrungszeugnis%'
        OR coalesce(education_label, '') ILIKE '%führungszeugnis%'
      );
  ELSIF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'sitter_documents'
      AND column_name = 'document_type'
  ) THEN
    INSERT INTO public.verification_reset_backup_20261216
      (table_name, row_id, old_status)
    SELECT 'sitter_documents', id, validation_status::text
    FROM public.sitter_documents
    WHERE validation_status = 'ai_checked'
      AND (
        document_type ILIKE '%fuehrungszeugnis%'
        OR document_type ILIKE '%führungszeugnis%'
      )
    ON CONFLICT (table_name, row_id) DO NOTHING;

    UPDATE public.sitter_documents
    SET validation_status = 'pending'
    WHERE validation_status = 'ai_checked'
      AND (
        document_type ILIKE '%fuehrungszeugnis%'
        OR document_type ILIKE '%führungszeugnis%'
      );
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'sitter_care_competencies'
      AND column_name = 'is_ai_verified'
  ) THEN
    INSERT INTO public.verification_reset_backup_20261216
      (table_name, row_id, old_status)
    SELECT 'sitter_care_competencies', id, 'true'
    FROM public.sitter_care_competencies
    WHERE is_ai_verified IS TRUE
    ON CONFLICT (table_name, row_id) DO NOTHING;

    UPDATE public.sitter_care_competencies
    SET is_ai_verified = false
    WHERE is_ai_verified IS TRUE;
  END IF;
END $$;

-- One suggestion row per document. Skip the index when live data already
-- has duplicates so this migration cannot fail on them.
DO $$
BEGIN
  IF to_regclass('public.sitter_verifications') IS NULL THEN
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.sitter_verifications
    GROUP BY document_id
    HAVING count(*) > 1
  ) THEN
    RAISE NOTICE 'uq_sitter_verifications_document_id skipped: duplicate document_id';
    RETURN;
  END IF;

  CREATE UNIQUE INDEX IF NOT EXISTS uq_sitter_verifications_document_id
    ON public.sitter_verifications (document_id);
END $$;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261216000200', 'verify_certificate_no_auto_verify');

COMMIT;
