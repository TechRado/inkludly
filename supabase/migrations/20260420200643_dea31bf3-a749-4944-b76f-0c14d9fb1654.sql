ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS pioneer_card_dismissed_at timestamptz DEFAULT NULL;