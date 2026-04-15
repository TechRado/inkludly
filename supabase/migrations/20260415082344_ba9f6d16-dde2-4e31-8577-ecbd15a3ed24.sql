
-- Create manual_trackings table for handshake-based session tracking
CREATE TABLE public.manual_trackings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  parent_id uuid NOT NULL,
  sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
  date date NOT NULL,
  start_time time without time zone NOT NULL,
  end_time time without time zone NOT NULL,
  created_by uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending_confirmation',
  parent_confirmed_at timestamp with time zone,
  sitter_confirmed_at timestamp with time zone,
  confirmed_at timestamp with time zone,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.manual_trackings ENABLE ROW LEVEL SECURITY;

-- Parents can view their own trackings
CREATE POLICY "Parents can view own trackings"
ON public.manual_trackings FOR SELECT
USING (auth.uid() = parent_id);

-- Sitters can view their own trackings
CREATE POLICY "Sitters can view own trackings"
ON public.manual_trackings FOR SELECT
USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

-- Parents can insert trackings as parent
CREATE POLICY "Parents can insert trackings"
ON public.manual_trackings FOR INSERT
WITH CHECK (auth.uid() = parent_id AND auth.uid() = created_by);

-- Sitters can insert trackings
CREATE POLICY "Sitters can insert trackings"
ON public.manual_trackings FOR INSERT
WITH CHECK (sitter_profile_id = get_own_sitter_profile_id(auth.uid()) AND auth.uid() = created_by);

-- Parents can update own trackings (for confirmation)
CREATE POLICY "Parents can update own trackings"
ON public.manual_trackings FOR UPDATE
USING (auth.uid() = parent_id);

-- Sitters can update own trackings (for confirmation)
CREATE POLICY "Sitters can update own trackings"
ON public.manual_trackings FOR UPDATE
USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));
