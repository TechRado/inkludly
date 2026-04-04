
CREATE TABLE public.availability_slots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  sitter_profile_id UUID NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_recurring BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_availability_slots_sitter ON public.availability_slots(sitter_profile_id);

ALTER TABLE public.availability_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Availability slots are publicly viewable"
ON public.availability_slots FOR SELECT
USING (true);

CREATE POLICY "Sitters can insert own slots"
ON public.availability_slots FOR INSERT
WITH CHECK (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

CREATE POLICY "Sitters can update own slots"
ON public.availability_slots FOR UPDATE
USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

CREATE POLICY "Sitters can delete own slots"
ON public.availability_slots FOR DELETE
USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

CREATE TRIGGER update_availability_slots_updated_at
BEFORE UPDATE ON public.availability_slots
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
