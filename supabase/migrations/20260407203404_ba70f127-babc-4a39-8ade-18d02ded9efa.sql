ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS has_pets boolean DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_smoker boolean DEFAULT false;