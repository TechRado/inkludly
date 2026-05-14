ALTER TABLE public.sitter_profiles_private
  ADD COLUMN IF NOT EXISTS birth_date date,
  ADD COLUMN IF NOT EXISTS phone text DEFAULT ''::text;