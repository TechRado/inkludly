CREATE TABLE public.favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid NOT NULL,
  sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parent_id, sitter_profile_id)
);

ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Parents can view own favorites" ON public.favorites
  FOR SELECT TO authenticated USING (auth.uid() = parent_id);

CREATE POLICY "Parents can insert own favorites" ON public.favorites
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = parent_id);

CREATE POLICY "Parents can delete own favorites" ON public.favorites
  FOR DELETE TO authenticated USING (auth.uid() = parent_id);