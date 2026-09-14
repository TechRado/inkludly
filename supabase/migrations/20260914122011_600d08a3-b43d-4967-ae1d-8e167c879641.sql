ALTER TABLE public.availability_slots
  ADD COLUMN IF NOT EXISTS ends_next_day boolean NOT NULL DEFAULT false;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS ends_next_day boolean NOT NULL DEFAULT false;

ALTER TABLE public.manual_trackings
  ADD COLUMN IF NOT EXISTS ends_next_day boolean NOT NULL DEFAULT false;

ALTER TYPE public.time_slot_type ADD VALUE IF NOT EXISTS 'nachts';