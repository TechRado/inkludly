-- Add 'active' status to booking_status enum
ALTER TYPE public.booking_status ADD VALUE IF NOT EXISTS 'active' BEFORE 'completed';

-- Add tracking columns to bookings
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS actual_start timestamptz;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS actual_end timestamptz;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS sitter_confirmed_at timestamptz;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS billing_type text DEFAULT 'verhinderungspflege';