
-- Add missing columns to sitter_profiles
ALTER TABLE public.sitter_profiles
ADD COLUMN IF NOT EXISTS setting_preference TEXT[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT false;

-- Create sitter_availability_slots table
CREATE TABLE public.sitter_availability_slots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  sitter_profile_id UUID NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
  day_date DATE NOT NULL,
  hour_of_day INTEGER NOT NULL CHECK (hour_of_day >= 0 AND hour_of_day <= 23),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT unique_sitter_slot UNIQUE (sitter_profile_id, day_date, hour_of_day)
);

-- Enable RLS
ALTER TABLE public.sitter_availability_slots ENABLE ROW LEVEL SECURITY;

-- Everyone can read slots
CREATE POLICY "Availability slots are publicly viewable"
ON public.sitter_availability_slots
FOR SELECT
USING (true);

-- Sitters can insert own slots
CREATE POLICY "Sitters can insert own availability slots"
ON public.sitter_availability_slots
FOR INSERT
WITH CHECK (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

-- Sitters can update own slots
CREATE POLICY "Sitters can update own availability slots"
ON public.sitter_availability_slots
FOR UPDATE
USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

-- Sitters can delete own slots
CREATE POLICY "Sitters can delete own availability slots"
ON public.sitter_availability_slots
FOR DELETE
USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));
