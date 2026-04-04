
-- Enum for time slots
CREATE TYPE public.time_slot_type AS ENUM ('vormittags', 'nachmittags', 'abends');

-- Sitter time slots table
CREATE TABLE public.sitter_time_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
  day_of_week integer NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  time_slot public.time_slot_type NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sitter_profile_id, day_of_week, time_slot)
);

ALTER TABLE public.sitter_time_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Time slots are publicly viewable"
  ON public.sitter_time_slots FOR SELECT
  USING (true);

CREATE POLICY "Sitters can insert own time slots"
  ON public.sitter_time_slots FOR INSERT
  WITH CHECK (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()));

CREATE POLICY "Sitters can delete own time slots"
  ON public.sitter_time_slots FOR DELETE
  USING (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()));

-- PLZ geodata table
CREATE TABLE public.plz_geodata (
  plz text PRIMARY KEY,
  lat numeric NOT NULL,
  lon numeric NOT NULL
);

ALTER TABLE public.plz_geodata ENABLE ROW LEVEL SECURITY;

CREATE POLICY "PLZ data is publicly viewable"
  ON public.plz_geodata FOR SELECT
  USING (true);

-- Add max_radius_km to sitter_profiles
ALTER TABLE public.sitter_profiles
  ADD COLUMN max_radius_km integer NOT NULL DEFAULT 10;

-- Haversine distance function
CREATE OR REPLACE FUNCTION public.calculate_distance_km(
  lat1 numeric, lon1 numeric,
  lat2 numeric, lon2 numeric
)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT 6371 * 2 * asin(sqrt(
    power(sin(radians((lat2 - lat1) / 2)), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) *
    power(sin(radians((lon2 - lon1) / 2)), 2)
  ))
$$;
