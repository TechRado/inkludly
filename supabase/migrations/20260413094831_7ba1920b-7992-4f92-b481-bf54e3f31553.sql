ALTER TABLE public.sitter_verifications
  ADD COLUMN IF NOT EXISTS ai_recommendation text;