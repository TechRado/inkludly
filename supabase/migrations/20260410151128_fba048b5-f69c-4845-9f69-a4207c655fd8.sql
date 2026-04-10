
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS iban text DEFAULT '';
ALTER TABLE public.sitter_profiles ADD COLUMN IF NOT EXISTS address text DEFAULT '';
ALTER TABLE public.sitter_profiles ADD COLUMN IF NOT EXISTS tax_id text DEFAULT '';
