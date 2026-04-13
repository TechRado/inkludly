
-- Table: sitter_special_skills
CREATE TABLE public.sitter_special_skills (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  sitter_profile_id UUID NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
  skill_key TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (sitter_profile_id, skill_key)
);

ALTER TABLE public.sitter_special_skills ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Special skills are publicly viewable"
  ON public.sitter_special_skills FOR SELECT USING (true);

CREATE POLICY "Sitters can insert own special skills"
  ON public.sitter_special_skills FOR INSERT
  WITH CHECK (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

CREATE POLICY "Sitters can delete own special skills"
  ON public.sitter_special_skills FOR DELETE
  USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

-- Table: child_required_skills
CREATE TABLE public.child_required_skills (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  child_id UUID NOT NULL REFERENCES public.children(id) ON DELETE CASCADE,
  skill_key TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (child_id, skill_key)
);

ALTER TABLE public.child_required_skills ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Parents can view own child required skills"
  ON public.child_required_skills FOR SELECT
  USING (child_id IN (SELECT id FROM children WHERE parent_id = auth.uid()));

CREATE POLICY "Parents can insert own child required skills"
  ON public.child_required_skills FOR INSERT
  WITH CHECK (child_id IN (SELECT id FROM children WHERE parent_id = auth.uid()));

CREATE POLICY "Parents can delete own child required skills"
  ON public.child_required_skills FOR DELETE
  USING (child_id IN (SELECT id FROM children WHERE parent_id = auth.uid()));

-- Table: child_required_qualifications
CREATE TABLE public.child_required_qualifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  child_id UUID NOT NULL REFERENCES public.children(id) ON DELETE CASCADE,
  qualification_key TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (child_id, qualification_key)
);

ALTER TABLE public.child_required_qualifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Parents can view own child required qualifications"
  ON public.child_required_qualifications FOR SELECT
  USING (child_id IN (SELECT id FROM children WHERE parent_id = auth.uid()));

CREATE POLICY "Parents can insert own child required qualifications"
  ON public.child_required_qualifications FOR INSERT
  WITH CHECK (child_id IN (SELECT id FROM children WHERE parent_id = auth.uid()));

CREATE POLICY "Parents can delete own child required qualifications"
  ON public.child_required_qualifications FOR DELETE
  USING (child_id IN (SELECT id FROM children WHERE parent_id = auth.uid()));
