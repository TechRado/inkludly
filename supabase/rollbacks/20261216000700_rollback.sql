-- Rollback for 20261216000700_drop_billing_rpcs.sql.
-- Restores the two functions this migration drops. Does not recreate the
-- policy "Parents with bookings can view sitter billing data": that policy
-- was already removed by 20260606193005 and this migration only drops it
-- again if Lovable put it back. Restoring it would reopen street and tax-id
-- reads for any parent with a booking or manual tracking.
--
-- Run in the Supabase SQL editor as postgres / supabase_admin.
-- Idempotent: CREATE OR REPLACE, GRANT is repeated safely.
-- Cleared confirmation_logs.ip_address values are not restored.

CREATE OR REPLACE FUNCTION public.get_sitter_billing_info(_sitter_profile_ids uuid[])
RETURNS TABLE (
  sitter_profile_id uuid,
  street text,
  house_number text,
  postal_code text,
  city text,
  address text,
  tax_id text,
  qualification_category text,
  qualification_description text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    spp.sitter_profile_id,
    spp.street,
    spp.house_number,
    spp.postal_code,
    spp.city,
    spp.address,
    spp.tax_id,
    spp.qualification_category,
    spp.qualification_description
  FROM public.sitter_profiles_private spp
  WHERE spp.sitter_profile_id = ANY(_sitter_profile_ids)
    AND (
      EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.sitter_profile_id = spp.sitter_profile_id
          AND b.parent_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.manual_trackings m
        WHERE m.sitter_profile_id = spp.sitter_profile_id
          AND m.parent_id = auth.uid()
      )
    );
$$;

GRANT EXECUTE ON FUNCTION public.get_sitter_billing_info(uuid[]) TO authenticated;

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
