-- Add new columns for transparent fee breakdown
ALTER TABLE public.bookings
ADD COLUMN IF NOT EXISTS sitter_earnings numeric DEFAULT NULL,
ADD COLUMN IF NOT EXISTS platform_fee numeric DEFAULT NULL;

-- Function to calculate booking price breakdown
CREATE OR REPLACE FUNCTION public.calculate_booking_price(
  _hourly_rate numeric,
  _duration_hours numeric,
  _service_fee numeric DEFAULT 2.50
)
RETURNS TABLE(total_price numeric, sitter_earnings numeric, platform_fee numeric)
LANGUAGE sql
IMMUTABLE
SET search_path = 'public'
AS $$
  SELECT
    (_hourly_rate + _service_fee) * _duration_hours AS total_price,
    _hourly_rate * _duration_hours AS sitter_earnings,
    _service_fee * _duration_hours AS platform_fee;
$$;