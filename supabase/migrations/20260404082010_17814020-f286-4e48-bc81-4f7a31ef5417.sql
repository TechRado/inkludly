
-- Create booking status enum
CREATE TYPE public.booking_status AS ENUM ('pending', 'confirmed', 'rejected');

-- Create bookings table
CREATE TABLE public.bookings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  parent_id UUID NOT NULL,
  sitter_profile_id UUID NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  status public.booking_status NOT NULL DEFAULT 'pending',
  message TEXT DEFAULT '',
  response_note TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- Parents can view their own bookings
CREATE POLICY "Parents can view own bookings"
  ON public.bookings FOR SELECT
  USING (auth.uid() = parent_id OR public.is_admin(auth.uid()));

-- Sitters can view bookings for their profile
CREATE POLICY "Sitters can view their bookings"
  ON public.bookings FOR SELECT
  USING (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()));

-- Parents can create bookings
CREATE POLICY "Parents can create bookings"
  ON public.bookings FOR INSERT
  WITH CHECK (auth.uid() = parent_id);

-- Sitters can update bookings (confirm/reject)
CREATE POLICY "Sitters can update booking status"
  ON public.bookings FOR UPDATE
  USING (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()));

-- Trigger for updated_at
CREATE TRIGGER update_bookings_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
