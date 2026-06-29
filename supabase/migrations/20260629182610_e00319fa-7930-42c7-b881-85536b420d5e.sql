-- Restrict cross-user reads on public.profiles to non-sensitive columns
-- Sensitive columns (care_level, billing_status, budget_boost_active, external_spent,
-- plans_verhinderungspflege, uses_entlastungsbetrag, wizard_completed) become readable
-- only via the SECURITY DEFINER function public.get_my_profile() (owner) or
-- public.list_profiles_for_admin/get_profile_for_admin (admin).

REVOKE SELECT ON public.profiles FROM anon, authenticated;

GRANT SELECT (
  id,
  user_id,
  full_name,
  last_name,
  avatar_url,
  bio,
  city,
  postal_code,
  has_pets,
  is_smoker,
  languages,
  native_languages,
  is_blocked,
  is_pioneer,
  pioneer_status,
  pioneer_card_dismissed_at,
  works_under_30h,
  created_at,
  updated_at
) ON public.profiles TO authenticated;

-- Service role keeps full access for edge functions and admin paths.
GRANT SELECT ON public.profiles TO service_role;