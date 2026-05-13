-- =========================================
-- 1. profiles_private (sensible Eigentümerdaten)
-- =========================================
CREATE TABLE IF NOT EXISTS public.profiles_private (
  profile_id uuid PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE,
  iban text DEFAULT ''::text,
  signature_data text,
  rv_number text DEFAULT ''::text,
  insurance_number text DEFAULT ''::text,
  street text DEFAULT ''::text,
  house_number text DEFAULT ''::text,
  preferred_insurance_key text,
  child_name_for_billing text DEFAULT ''::text,
  care_start_date date,
  pension_application_generated_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Daten kopieren
INSERT INTO public.profiles_private (
  profile_id, user_id, iban, signature_data, rv_number, insurance_number,
  street, house_number, preferred_insurance_key, child_name_for_billing,
  care_start_date, pension_application_generated_at
)
SELECT
  id, user_id, COALESCE(iban,''), signature_data, COALESCE(rv_number,''),
  COALESCE(insurance_number,''), COALESCE(street,''), COALESCE(house_number,''),
  preferred_insurance_key, COALESCE(child_name_for_billing,''),
  care_start_date, pension_application_generated_at
FROM public.profiles
ON CONFLICT (profile_id) DO NOTHING;

ALTER TABLE public.profiles_private ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can view own private profile"
  ON public.profiles_private FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all private profiles"
  ON public.profiles_private FOR SELECT TO authenticated
  USING (is_admin(auth.uid()));

CREATE POLICY "Owner can insert own private profile"
  ON public.profiles_private FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Owner can update own private profile"
  ON public.profiles_private FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can update all private profiles"
  ON public.profiles_private FOR UPDATE TO authenticated
  USING (is_admin(auth.uid())) WITH CHECK (is_admin(auth.uid()));

CREATE POLICY "Admins can delete private profiles"
  ON public.profiles_private FOR DELETE TO authenticated
  USING (is_admin(auth.uid()));

CREATE TRIGGER update_profiles_private_updated_at
  BEFORE UPDATE ON public.profiles_private
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Sensible Spalten aus profiles entfernen
ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS iban,
  DROP COLUMN IF EXISTS signature_data,
  DROP COLUMN IF EXISTS rv_number,
  DROP COLUMN IF EXISTS insurance_number,
  DROP COLUMN IF EXISTS street,
  DROP COLUMN IF EXISTS house_number,
  DROP COLUMN IF EXISTS preferred_insurance_key,
  DROP COLUMN IF EXISTS child_name_for_billing,
  DROP COLUMN IF EXISTS care_start_date,
  DROP COLUMN IF EXISTS pension_application_generated_at;

-- =========================================
-- 2. sitter_profiles_private
-- =========================================
CREATE TABLE IF NOT EXISTS public.sitter_profiles_private (
  sitter_profile_id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  tax_id text DEFAULT ''::text,
  address text DEFAULT ''::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

INSERT INTO public.sitter_profiles_private (sitter_profile_id, user_id, tax_id, address)
SELECT sp.id, p.user_id, COALESCE(sp.tax_id,''), COALESCE(sp.address,'')
FROM public.sitter_profiles sp
JOIN public.profiles p ON p.id = sp.profile_id
ON CONFLICT (sitter_profile_id) DO NOTHING;

ALTER TABLE public.sitter_profiles_private ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can view own sitter private"
  ON public.sitter_profiles_private FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view sitter private"
  ON public.sitter_profiles_private FOR SELECT TO authenticated
  USING (is_admin(auth.uid()));

CREATE POLICY "Owner can insert own sitter private"
  ON public.sitter_profiles_private FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Owner can update own sitter private"
  ON public.sitter_profiles_private FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can update sitter private"
  ON public.sitter_profiles_private FOR UPDATE TO authenticated
  USING (is_admin(auth.uid())) WITH CHECK (is_admin(auth.uid()));

CREATE TRIGGER update_sitter_profiles_private_updated_at
  BEFORE UPDATE ON public.sitter_profiles_private
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.sitter_profiles
  DROP COLUMN IF EXISTS tax_id,
  DROP COLUMN IF EXISTS address;
