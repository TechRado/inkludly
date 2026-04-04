ALTER TABLE public.children
  ADD COLUMN health_insurance text DEFAULT '',
  ADD COLUMN insurance_number text DEFAULT '',
  ADD COLUMN care_level integer;