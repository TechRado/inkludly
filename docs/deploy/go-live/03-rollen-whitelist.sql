-- Datei 03. Rollen bei der Anmeldung begrenzen. #8 ist auf main.
-- Die Datei unter supabase/migrations bleibt unverändert.
-- BEGIN und COMMIT: entweder gilt die ganze Datei, oder nichts.
-- Bei einer Fehlermeldung: STOPP. Nicht noch einmal auf Ausführen klicken.
-- Wahrscheinlich kommen mehrere Rückfragen. Jede nur bestätigen, wenn sie diese Datei zeigt.

BEGIN;

-- H7: Rollenvergabe bei der Registrierung festschreiben.
--
-- Geprüft wurden alle Dateien unter supabase/migrations (Stand vor dieser
-- Datei). Es gibt genau eine Definition von public.handle_new_user und genau
-- einen Trigger auf auth.users. 20260513150255 entzieht nur EXECUTE und
-- ersetzt die Insert-Policy; den Funktionskörper ändert keine spätere Datei.
-- Diese Migration sucht keine Trigger per Textmuster und führt kein
-- dynamisches DROP aus. Entfernt werden nur die hier genannten Namen.
--
-- Bisherige Definition, vollständig, aus
-- supabase/migrations/20260403161252_c5a7d6b5-fe12-480a-a121-36a991d8e643.sql:
--
-- CREATE OR REPLACE FUNCTION public.handle_new_user()
-- RETURNS TRIGGER
-- LANGUAGE plpgsql SECURITY DEFINER
-- SET search_path = public
-- AS $$
-- BEGIN
--   INSERT INTO public.profiles (user_id, full_name)
--   VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));
--   RETURN NEW;
-- END;
-- $$;
--
-- CREATE TRIGGER on_auth_user_created
--   AFTER INSERT ON auth.users
--   FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
--
-- Der bisherige Körper legt nur public.profiles an, kein user_roles.
-- Dieses Insert bleibt erhalten. Zusätzlich vergibt die Funktion höchstens
-- eine Nicht-Admin-Rolle. Die UI sendet "parent" oder "sitter"; das Enum
-- public.app_role ist 'eltern' | 'fachkraft' | 'admin'. "parent" ist keine
-- gültige Enum-Ausprägung und würde beim Cast werfen. Die sichere
-- Standardrolle ist deshalb 'eltern'.
--
-- Bestehende Zeilen in public.user_roles werden nicht geändert.
--
-- BEFORE-Trigger auf derselben Tabelle laufen alphabetisch nach dem Namen.
-- trg_guard_user_role_assignment sieht NEW, bevor ein später benannter
-- Trigger (QC: zzz_rw) die Rolle auf admin umschreibt. Der Constraint-Trigger
-- unten läuft erst am Ende der Anweisung und verwirft dieses Ergebnis.

CREATE OR REPLACE FUNCTION public.user_role_write_is_authorized()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  jwt_role text := '';
  claims text;
BEGIN
  -- service_role oder ein eingeloggter Admin. Kein leeres JWT: Signup und
  -- SQL-Editor laufen oft ohne JWT und dürfen darüber kein admin setzen.
  BEGIN
    jwt_role := lower(coalesce(auth.role(), ''));
  EXCEPTION WHEN OTHERS THEN
    jwt_role := '';
  END;

  IF jwt_role = '' THEN
    jwt_role := lower(coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), ''));
  END IF;

  IF jwt_role = '' THEN
    claims := nullif(current_setting('request.jwt.claims', true), '');
    IF claims IS NOT NULL THEN
      BEGIN
        jwt_role := lower(coalesce(claims::jsonb ->> 'role', ''));
      EXCEPTION WHEN OTHERS THEN
        jwt_role := '';
      END;
    END IF;
  END IF;

  IF jwt_role = 'service_role' THEN
    RETURN true;
  END IF;

  IF jwt_role = 'authenticated'
     AND auth.uid() IS NOT NULL
     AND public.is_admin(auth.uid()) THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_user_role_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  _jwt_role text := lower(coalesce(auth.role(), ''));
BEGIN
  -- Direkte Schreibzugriffe mit einem Endnutzer-JWT sind Self-Service.
  -- service_role und ein eingeloggter Admin (App-Pfad) bleiben erlaubt.
  IF NOT public.user_role_write_is_authorized()
     AND _jwt_role IN ('anon', 'authenticated')
     AND (TG_OP = 'UPDATE' OR pg_catalog.pg_trigger_depth() = 1) THEN
    RAISE EXCEPTION 'Rollen können nur bei der Registrierung vergeben werden'
      USING ERRCODE = '42501';
  END IF;

  -- admin nie aus einem anderen Trigger. Die Zeile wird verworfen, die
  -- Registrierung selbst läuft weiter (handle_new_user setzt dann 'eltern').
  IF NEW.role = 'admin'::public.app_role
     AND pg_catalog.pg_trigger_depth() > 1 THEN
    RETURN NULL;
  END IF;

  -- Zweites Rollen-Insert aus einem Signup-Trigger überspringen, nicht werfen.
  IF TG_OP = 'INSERT'
     AND pg_catalog.pg_trigger_depth() > 1
     AND EXISTS (
       SELECT 1
       FROM public.user_roles AS existing
       WHERE existing.user_id = NEW.user_id
     ) THEN
    RETURN NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_user_role_assignment ON public.user_roles;
CREATE TRIGGER trg_guard_user_role_assignment
  BEFORE INSERT OR UPDATE ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_user_role_assignment();

-- parent/eltern -> eltern, sitter/fachkraft -> fachkraft.
-- Leer, unbekannt und admin fallen auf eltern. Dieselbe Abbildung nutzt
-- handle_new_user und der Constraint, damit sie nicht auseinanderlaufen.
CREATE OR REPLACE FUNCTION public.role_from_signup_metadata(_raw text)
RETURNS public.app_role
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
  SELECT CASE lower(btrim(coalesce(_raw, '')))
    WHEN 'sitter' THEN 'fachkraft'::public.app_role
    WHEN 'fachkraft' THEN 'fachkraft'::public.app_role
    ELSE 'eltern'::public.app_role
  END
$$;

-- Sieht die Zeile, nachdem jeder BEFORE-Trigger sie verändert hat.
-- Ohne service_role und ohne eingeloggten Admin muss die Rolle in der
-- Whitelist liegen UND aus den Anmeldedaten stammen. Die Whitelist allein
-- reicht nicht: ein späterer Trigger auf auth.users kann eine eben
-- geschriebene Eltern-Rolle auf fachkraft ändern, und fachkraft ist erlaubt.
-- INITIALLY IMMEDIATE: am Ende der Anweisung, nicht erst am Transaktionsende.
CREATE OR REPLACE FUNCTION public.enforce_user_role_whitelist()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  _meta text;
  _expected public.app_role;
BEGIN
  IF public.user_role_write_is_authorized() THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM 'eltern'::public.app_role
     AND NEW.role IS DISTINCT FROM 'fachkraft'::public.app_role THEN
    RAISE EXCEPTION 'unzulässige Rolle %', NEW.role
      USING ERRCODE = '42501';
  END IF;

  SELECT u.raw_user_meta_data ->> 'role'
    INTO _meta
  FROM auth.users AS u
  WHERE u.id = NEW.user_id;

  _expected := public.role_from_signup_metadata(_meta);

  IF NEW.role IS DISTINCT FROM _expected THEN
    RAISE EXCEPTION 'unzulässige Rolle %', NEW.role
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_user_role_whitelist_constraint ON public.user_roles;
CREATE CONSTRAINT TRIGGER trg_user_role_whitelist_constraint
  AFTER INSERT OR UPDATE ON public.user_roles
  DEFERRABLE INITIALLY IMMEDIATE
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_user_role_whitelist();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  _meta_role text;
  _role public.app_role;
BEGIN
  -- Gleicher Profil-Insert wie in 20260403161252. NOT EXISTS verhindert nur,
  -- dass ein bereits vorhandenes Profil die Registrierung abbricht.
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles AS p WHERE p.user_id = NEW.id
  ) THEN
    INSERT INTO public.profiles (user_id, full_name)
    VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''));
  END IF;

  -- parent/eltern -> eltern, sitter/fachkraft -> fachkraft.
  -- Leer, unbekannt und admin fallen auf die Standardrolle eltern, ohne Fehler.
  -- Dieselbe Funktion prüft der Constraint gegen auth.users, damit ein
  -- späterer Trigger die Rolle nicht auf eine andere Whitelist-Rolle dreht.
  _meta_role := NEW.raw_user_meta_data ->> 'role';
  _role := public.role_from_signup_metadata(_meta_role);

  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles AS ur WHERE ur.user_id = NEW.id
  ) THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, _role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- Einziger Trigger-Name auf auth.users in supabase/migrations.
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Insert-Policy-Namen auf user_roles in supabase/migrations.
-- SELECT- und DELETE-Policies bleiben.
DROP POLICY IF EXISTS "Users can insert own role" ON public.user_roles;
DROP POLICY IF EXISTS "Users can self-assign only non-admin roles" ON public.user_roles;

REVOKE INSERT, UPDATE ON TABLE public.user_roles FROM PUBLIC, anon, authenticated;
REVOKE TRUNCATE ON TABLE public.user_roles FROM anon, authenticated;
REVOKE INSERT (id, user_id, role, created_at), UPDATE (id, user_id, role, created_at)
  ON TABLE public.user_roles FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_user_role_assignment() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.user_role_write_is_authorized() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_user_role_whitelist() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.role_from_signup_metadata(text) FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.handle_new_user() IS
  'Legt das Profil an und vergibt bei Signup genau eine Rolle: sitter/fachkraft -> fachkraft, sonst eltern (parent, leer, unbekannt, admin). Wirft bei der Rolle nicht.';

COMMENT ON FUNCTION public.guard_user_role_assignment() IS
  'Blockiert Self-Service-Schreibzugriffe auf user_roles. Admin- oder Zweitrollen aus einem Signup-Trigger werden übersprungen, ohne die Registrierung abzubrechen.';

COMMENT ON FUNCTION public.role_from_signup_metadata(text) IS
  'sitter/fachkraft -> fachkraft, sonst eltern. Gemeinsame Abbildung für Signup und Constraint.';

COMMENT ON FUNCTION public.enforce_user_role_whitelist() IS
  'AFTER-Constraint: ohne service_role oder eingeloggten Admin nur die Rolle aus den Anmeldedaten (eltern oder fachkraft). Fängt zzz_rw und einen späteren auth.users-Trigger.';

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261216000300', 'signup_role_whitelist');

COMMIT;
