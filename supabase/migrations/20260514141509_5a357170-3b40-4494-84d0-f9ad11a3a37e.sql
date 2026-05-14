ALTER TABLE public.sitter_profiles_private
  ADD COLUMN IF NOT EXISTS street text DEFAULT '',
  ADD COLUMN IF NOT EXISTS house_number text DEFAULT '',
  ADD COLUMN IF NOT EXISTS postal_code text DEFAULT '',
  ADD COLUMN IF NOT EXISTS city text DEFAULT '',
  ADD COLUMN IF NOT EXISTS email text DEFAULT '',
  ADD COLUMN IF NOT EXISTS qualification_category text DEFAULT '',
  ADD COLUMN IF NOT EXISTS qualification_description text DEFAULT '';