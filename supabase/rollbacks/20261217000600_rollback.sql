-- Rollback für 20261217000600_rollen_nur_fuer_sich_selbst.sql (#121).
-- Im SQL-Editor als postgres ausführen. Danach die Versionszeile
-- 20261217000600 aus supabase_migrations.schema_migrations löschen.
-- Stellt die Funktionen aus 20260403161252 wieder her. Löscht keine Daten.

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(_user_id, 'admin')
$$;

GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO PUBLIC;
