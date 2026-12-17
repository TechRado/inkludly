-- #121: has_role und is_admin verraten keine fremden Rollen mehr.
-- Bisher konnte jede Person, auch ohne Login, per RPC fragen, ob eine
-- beliebige user_id admin ist. Alle Policies und der App-Code fragen nur
-- nach der eigenen ID (auth.uid()). Geprüft: 52x is_admin(auth.uid()),
-- 4x has_role(auth.uid(), ...), Edge Function purge-fuehrungszeugnis-copies
-- ruft is_admin mit der eigenen ID.
--
-- EXECUTE für anon bleibt bewusst: Viele Policies ohne "TO" rufen
-- is_admin(auth.uid()) auf. Ohne EXECUTE bekäme anon dort einen
-- Rechtefehler statt leerer Ergebnisse. Stattdessen antworten die
-- Funktionen für Clients nur noch zur eigenen ID.
-- Ohne JWT (SQL-Editor, Trigger, Cron) und mit service_role bleibt alles
-- wie bisher.
-- Wiederholbar.

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
  AND (
    coalesce(_user_id = auth.uid(), false)
    OR lower(coalesce(
      nullif(current_setting('request.jwt.claim.role', true), ''),
      nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
      ''
    )) NOT IN ('anon', 'authenticated')
  )
$$;

CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(_user_id, 'admin')
$$;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO anon, authenticated, service_role;
