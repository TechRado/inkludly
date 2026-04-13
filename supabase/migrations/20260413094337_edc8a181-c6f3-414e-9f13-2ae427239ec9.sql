ALTER TABLE public.sitter_verifications
  ADD COLUMN IF NOT EXISTS skills_summary text,
  ADD COLUMN IF NOT EXISTS document_category text DEFAULT 'formal';