
-- ============================================================
-- Fix 1: sitter_profiles_private — restrict parent access to billing-only fields
-- ============================================================
DROP POLICY IF EXISTS "Parents with bookings can view sitter billing data"
  ON public.sitter_profiles_private;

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

-- ============================================================
-- Fix 2: profiles — revoke direct SELECT on sensitive financial/care columns
-- ============================================================
REVOKE SELECT (
  external_spent, budget_boost_active, billing_status,
  uses_entlastungsbetrag, plans_verhinderungspflege,
  works_under_30h, care_level, is_pioneer, pioneer_status,
  pioneer_card_dismissed_at, wizard_completed
) ON public.profiles FROM anon, authenticated;

-- Owner: full profile via function
CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS SETOF public.profiles
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM public.profiles WHERE user_id = auth.uid();
$$;
GRANT EXECUTE ON FUNCTION public.get_my_profile() TO authenticated;

-- Admin: full row by user_id
CREATE OR REPLACE FUNCTION public.get_profile_for_admin(_user_id uuid)
RETURNS SETOF public.profiles
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'unauthorized';
  END IF;
  RETURN QUERY SELECT * FROM public.profiles WHERE user_id = _user_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_profile_for_admin(uuid) TO authenticated;

-- Admin: list of all profiles with full fields for admin dashboard
CREATE OR REPLACE FUNCTION public.list_profiles_for_admin()
RETURNS SETOF public.profiles
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'unauthorized';
  END IF;
  RETURN QUERY SELECT * FROM public.profiles ORDER BY created_at DESC;
END;
$$;
GRANT EXECUTE ON FUNCTION public.list_profiles_for_admin() TO authenticated;
