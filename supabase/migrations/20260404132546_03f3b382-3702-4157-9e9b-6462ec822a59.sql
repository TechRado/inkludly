
-- Remove rows with old enum values
DELETE FROM public.sitter_profile_specializations WHERE specialization IN ('uk_profi', 'krisensicher');

-- Add new value
ALTER TYPE public.specialization_type ADD VALUE IF NOT EXISTS 'rollstuhl';

-- Recreate enum without old values
-- We need to: create new type, migrate column, drop old, rename new
CREATE TYPE public.specialization_type_new AS ENUM ('autismus_buddy', 'pflege_erfahren', 'gebaerdensprache', 'rollstuhl');

ALTER TABLE public.sitter_profile_specializations
  ALTER COLUMN specialization TYPE public.specialization_type_new
  USING specialization::text::public.specialization_type_new;

DROP TYPE public.specialization_type;
ALTER TYPE public.specialization_type_new RENAME TO specialization_type;
