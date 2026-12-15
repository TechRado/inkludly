-- Rollback for 20261216000200_verify_certificate_no_auto_verify.sql.
-- Restores rows from public.verification_reset_backup_20261216.
--
-- Run this in the Supabase SQL editor (role postgres / supabase_admin, no JWT).
-- The verification trigger allows that session to write the previous status
-- back. Do not run it with an admin user JWT: that path only accepts
-- manual_approved after an admin_confirmed row.
-- Idempotent: applying it twice writes the same values.

UPDATE public.sitter_profiles AS sp
SET
  is_verified = b.old_is_verified,
  verification_status = b.old_status
FROM public.verification_reset_backup_20261216 AS b
WHERE b.table_name = 'sitter_profiles'
  AND b.row_id = sp.id;

UPDATE public.sitter_documents AS d
SET validation_status = b.old_status::public.document_status
FROM public.verification_reset_backup_20261216 AS b
WHERE b.table_name = 'sitter_documents'
  AND b.row_id = d.id
  AND b.old_status IS NOT NULL;

UPDATE public.sitter_care_competencies AS c
SET is_ai_verified = true
FROM public.verification_reset_backup_20261216 AS b
WHERE b.table_name = 'sitter_care_competencies'
  AND b.row_id = c.id;
