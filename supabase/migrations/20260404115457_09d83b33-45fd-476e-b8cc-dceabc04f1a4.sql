-- Add 'completed' to booking_status enum
ALTER TYPE public.booking_status ADD VALUE IF NOT EXISTS 'completed';

-- Add billing snapshot columns to bookings
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS hourly_rate_at_booking numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS total_price numeric DEFAULT NULL;

-- Add billing-related fields to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS child_name_for_billing text DEFAULT '',
  ADD COLUMN IF NOT EXISTS insurance_number text DEFAULT '',
  ADD COLUMN IF NOT EXISTS care_level integer DEFAULT NULL;