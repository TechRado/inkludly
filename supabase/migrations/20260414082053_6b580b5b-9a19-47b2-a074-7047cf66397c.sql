
ALTER TABLE public.sitter_care_competencies
ADD COLUMN is_ai_verified boolean NOT NULL DEFAULT false;

CREATE TABLE public.ai_skill_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
  care_need_type care_need_type NOT NULL,
  source_document_id uuid REFERENCES public.sitter_documents(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  accepted boolean NOT NULL DEFAULT false,
  UNIQUE(sitter_profile_id, care_need_type)
);

ALTER TABLE public.ai_skill_suggestions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Sitters can view own suggestions"
ON public.ai_skill_suggestions FOR SELECT
USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

CREATE POLICY "Sitters can delete own suggestions"
ON public.ai_skill_suggestions FOR DELETE
USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

CREATE POLICY "Sitters can update own suggestions"
ON public.ai_skill_suggestions FOR UPDATE
USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

CREATE POLICY "Authenticated users can insert suggestions"
ON public.ai_skill_suggestions FOR INSERT
WITH CHECK (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

CREATE POLICY "Competencies can be updated by own sitter"
ON public.sitter_care_competencies FOR UPDATE
USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));
