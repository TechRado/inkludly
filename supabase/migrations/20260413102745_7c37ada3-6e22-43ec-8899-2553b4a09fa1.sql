
-- Create sitter_educations table
CREATE TABLE public.sitter_educations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
  education_type text NOT NULL,
  label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.sitter_educations ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Educations are publicly viewable"
ON public.sitter_educations FOR SELECT
USING (true);

CREATE POLICY "Sitters can insert own educations"
ON public.sitter_educations FOR INSERT
WITH CHECK (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

CREATE POLICY "Sitters can delete own educations"
ON public.sitter_educations FOR DELETE
USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

-- Add education fields to sitter_documents
ALTER TABLE public.sitter_documents
  ADD COLUMN education_id uuid REFERENCES public.sitter_educations(id) ON DELETE SET NULL,
  ADD COLUMN education_label text;
