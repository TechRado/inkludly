
ALTER TABLE public.sitter_profiles
ADD COLUMN is_career_changer boolean NOT NULL DEFAULT false;

ALTER TABLE public.sitter_verifications
ADD COLUMN verification_source text NOT NULL DEFAULT 'formal';
