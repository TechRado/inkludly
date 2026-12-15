-- H7: Rollenvergabe bei der Registrierung festschreiben.
--
-- src/pages/Auth.tsx schreibt options.data.role in auth.users.raw_user_meta_data.
-- Die UI sendet "parent" oder "sitter"; das Enum public.app_role heißt
-- 'eltern' | 'fachkraft' | 'admin'. Diese Migration vergibt daraus höchstens
-- eine Nicht-Admin-Rolle, und zwar nur im Signup-Trigger.
--
-- admin wird weder aus Metadaten noch über Self-Service-Policies vergeben.
-- Bestehende Zeilen in public.user_roles werden nicht geändert, gelöscht
-- oder ergänzt (auch keine Admin-Rollen und keine Nutzer ohne Rolle).

CREATE OR REPLACE FUNCTION public.guard_user_role_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _jwt_role text := lower(coalesce(auth.role(), ''));
BEGIN
  -- Direkte Schreibzugriffe mit einem Endnutzer-JWT sind Self-Service.
  -- handle_new_user läuft als verschachtelter Trigger (Tiefe > 1). Dort darf
  -- eine Whitelist-Rolle entstehen; admin wird unten verworfen.
  IF _jwt_role IN ('anon', 'authenticated')
     AND (TG_OP = 'UPDATE' OR pg_catalog.pg_trigger_depth() = 1) THEN
    RAISE EXCEPTION 'Rollen können nur bei der Registrierung vergeben werden'
      USING ERRCODE = '42501';
  END IF;

  -- admin nie aus einem Signup-Trigger und nie mit einem Endnutzer-JWT.
  -- Direktes SQL ohne JWT (Supabase SQL-Editor) und service_role bleiben möglich.
  IF NEW.role = 'admin'::public.app_role
     AND (
       pg_catalog.pg_trigger_depth() > 1
       OR _jwt_role IN ('anon', 'authenticated')
     ) THEN
    RAISE EXCEPTION 'Die Rolle admin kann nicht über Metadaten oder Self-Service vergeben werden'
      USING ERRCODE = '42501';
  END IF;

  -- Ein zweiter Signup-Trigger darf keine weitere Rolle hinterherschieben.
  IF TG_OP = 'INSERT'
     AND pg_catalog.pg_trigger_depth() > 1
     AND EXISTS (
       SELECT 1
       FROM public.user_roles AS existing
       WHERE existing.user_id = NEW.user_id
     ) THEN
    RAISE EXCEPTION 'Bei der Registrierung wird nur eine Rolle vergeben'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_user_role_assignment ON public.user_roles;
CREATE TRIGGER trg_guard_user_role_assignment
  BEFORE INSERT OR UPDATE ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_user_role_assignment();

-- Lovable kann einen zweiten Trigger nur in der Live-DB angelegt haben.
-- Der würde die Whitelist umgehen oder die Registrierung am Unique-Constraint
-- scheitern lassen. Entfernt wird nur so ein Trigger, nicht die Funktion
-- selbst (die bleibt zur Einsicht) und nicht handle_new_user.
DO $$
DECLARE
  r record;
  dropped_count integer := 0;
BEGIN
  FOR r IN
    SELECT t.tgname AS trigger_name, p.proname AS function_name
    FROM pg_trigger AS t
    JOIN pg_proc AS p ON p.oid = t.tgfoid
    WHERE t.tgrelid = 'auth.users'::regclass
      AND NOT t.tgisinternal
      AND p.proname IS DISTINCT FROM 'handle_new_user'
      AND p.prokind = 'f'
      AND p.prolang IN (
        SELECT oid FROM pg_language WHERE lanname IN ('plpgsql', 'sql')
      )
      AND strpos(lower(pg_get_functiondef(p.oid)), 'user_roles') > 0
      AND strpos(lower(pg_get_functiondef(p.oid)), 'raw_user_meta_data') > 0
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON auth.users', r.trigger_name);
    RAISE NOTICE 'H7: Trigger % auf auth.users entfernt (Funktion % bleibt erhalten).',
      r.trigger_name, r.function_name;
    dropped_count := dropped_count + 1;
  END LOOP;

  IF dropped_count = 0 THEN
    RAISE NOTICE 'H7: Kein zusätzlicher Signup-Trigger gefunden, der user_roles aus raw_user_meta_data setzt.';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _meta_role text;
  _role public.app_role;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles AS p WHERE p.user_id = NEW.id
  ) THEN
    INSERT INTO public.profiles (user_id, full_name)
    VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''));
  END IF;

  -- Whitelist. Alles andere, insbesondere "admin", ergibt keine Rolle.
  _meta_role := lower(btrim(COALESCE(NEW.raw_user_meta_data ->> 'role', '')));
  _role := CASE _meta_role
    WHEN 'parent' THEN 'eltern'::public.app_role
    WHEN 'eltern' THEN 'eltern'::public.app_role
    WHEN 'sitter' THEN 'fachkraft'::public.app_role
    WHEN 'fachkraft' THEN 'fachkraft'::public.app_role
    ELSE NULL
  END;

  IF _role IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.user_roles AS ur WHERE ur.user_id = NEW.id
  ) THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, _role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Self-Service schließen: bisher durfte authenticated jede Nicht-Admin-Rolle
-- jederzeit und mehrfach anlegen ("Users can self-assign only non-admin roles").
-- Die Rolle entsteht nur noch in handle_new_user. SELECT- und DELETE-Policies
-- (eigene Rolle lesen, Admin löscht) bleiben.
DROP POLICY IF EXISTS "Users can insert own role" ON public.user_roles;
DROP POLICY IF EXISTS "Users can self-assign only non-admin roles" ON public.user_roles;

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'user_roles'
      AND cmd IN ('INSERT', 'UPDATE', 'ALL')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.user_roles', r.policyname);
    RAISE NOTICE 'H7: Policy % auf user_roles entfernt.', r.policyname;
  END LOOP;
END $$;

REVOKE INSERT, UPDATE ON TABLE public.user_roles FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.guard_user_role_assignment() FROM PUBLIC;

DO $$
DECLARE
  role_name text;
  col text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format(
        'REVOKE INSERT, UPDATE ON TABLE public.user_roles FROM %I',
        role_name
      );
      EXECUTE format(
        'REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM %I',
        role_name
      );
      EXECUTE format(
        'REVOKE EXECUTE ON FUNCTION public.guard_user_role_assignment() FROM %I',
        role_name
      );
      FOR col IN
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'user_roles'
      LOOP
        EXECUTE format(
          'REVOKE INSERT (%I), UPDATE (%I) ON TABLE public.user_roles FROM %I',
          col, col, role_name
        );
      END LOOP;
    END IF;
  END LOOP;

  FOR col IN
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'user_roles'
  LOOP
    EXECUTE format(
      'REVOKE INSERT (%I), UPDATE (%I) ON TABLE public.user_roles FROM PUBLIC',
      col, col
    );
  END LOOP;
END $$;

COMMENT ON FUNCTION public.handle_new_user() IS
  'Legt das Profil an und vergibt bei Signup höchstens eine Rolle aus raw_user_meta_data.role: parent/eltern -> eltern, sitter/fachkraft -> fachkraft. admin und unbekannte Werte werden ignoriert.';

COMMENT ON FUNCTION public.guard_user_role_assignment() IS
  'Blockiert Self-Service-Schreibzugriffe auf user_roles und jede Admin-Vergabe aus einem Trigger oder einem anon/authenticated-JWT.';
