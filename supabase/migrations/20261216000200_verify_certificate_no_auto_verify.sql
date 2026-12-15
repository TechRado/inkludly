-- K4/H4/H9: undo automatic AI verification.
-- verify-certificate used to set verification_status = 'ai_pre_verified'
-- (and is_verified = true on a high score) without an admin. In this repo
-- that status is only written by that function. manual_approved rows are
-- admin releases and stay as they are.
--
-- Führungszeugnisse that the function only marked ai_checked go back to the
-- manual queue (pending). validated and rejected documents are left alone:
-- an admin can set those, and this migration cannot tell the two apart.
-- Storage files and sitter_verifications rows are not deleted.
-- Idempotent: a second run matches no remaining rows.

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
    UPDATE public.sitter_documents
    SET validation_status = 'pending'
    WHERE validation_status = 'ai_checked'
      AND (
        document_type ILIKE '%fuehrungszeugnis%'
        OR document_type ILIKE '%führungszeugnis%'
      );
  END IF;
END $$;
