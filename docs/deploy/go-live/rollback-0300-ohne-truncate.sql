-- Rückweg für 0300, nur wenn die Qualitätskontrolle es sagt.
-- Die Datei unter supabase/rollbacks bleibt unverändert.
-- Diese Kopie gibt TRUNCATE nicht an anon oder authenticated zurück.
-- Die Insert-Policy aus 20260513150255 kommt zurück. admin bleibt darin ausgeschlossen.

-- Rollback für supabase/migrations/20261216000300_signup_role_whitelist.sql
--
-- Stellt den Zustand unmittelbar vor dieser Migration wieder her:
-- handle_new_user aus 20260403161252 (nur Profil, keine user_roles) und die
-- Insert-Policy aus 20260513150255. EXECUTE auf handle_new_user bleibt
-- anon/authenticated/PUBLIC entzogen, wie seit 20260513150255.
--
-- Damit ist Self-Service für eltern/fachkraft wieder erlaubt. admin bleibt
-- in dieser Policy ausgeschlossen. Nicht gegen die Live-DB ausführen, bevor
-- die Vorwärtsmigration angewendet wurde und Alex das Rollback freigibt.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS trg_user_role_whitelist_constraint ON public.user_roles;
DROP FUNCTION IF EXISTS public.enforce_user_role_whitelist();
DROP FUNCTION IF EXISTS public.role_from_signup_metadata(text);

DROP TRIGGER IF EXISTS trg_guard_user_role_assignment ON public.user_roles;
DROP FUNCTION IF EXISTS public.guard_user_role_assignment();
DROP FUNCTION IF EXISTS public.user_role_write_is_authorized();

DROP POLICY IF EXISTS "Users can insert own role" ON public.user_roles;
DROP POLICY IF EXISTS "Users can self-assign only non-admin roles" ON public.user_roles;
CREATE POLICY "Users can self-assign only non-admin roles"
  ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND role <> 'admin'::public.app_role);

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.handle_new_user() IS NULL;
