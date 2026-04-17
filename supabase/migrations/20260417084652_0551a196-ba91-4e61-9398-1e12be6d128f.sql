ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS rv_number text DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS care_start_date date;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pension_application_generated_at timestamptz;