-- #119: Rollen eltern und fachkraft wirken in RLS.
-- Entscheidung Alex 17.12.2026: Ein Konto hat genau eine Rolle.
--   - sitter_profiles anlegen: nur mit Rolle fachkraft.
--   - children anlegen: nur mit Rolle eltern.
--   - bookings anlegen: nur mit Rolle eltern.
-- Rollen vergibt nur der Signup-Trigger (20261216000300). Bestehende Zeilen
-- bleiben unverändert. Die Regel gilt nur für neue Einträge.
-- has_role ist SECURITY DEFINER mit search_path (20260403161252).
-- Wiederholbar: DROP POLICY IF EXISTS vor jedem CREATE POLICY.

DROP POLICY IF EXISTS "Sitters can insert own profile" ON public.sitter_profiles;
CREATE POLICY "Sitters can insert own profile" ON public.sitter_profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    profile_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
    AND public.has_role(auth.uid(), 'fachkraft'::public.app_role)
  );

DROP POLICY IF EXISTS "Parents can insert children" ON public.children;
CREATE POLICY "Parents can insert children" ON public.children FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = parent_id
    AND public.has_role(auth.uid(), 'eltern'::public.app_role)
  );

DROP POLICY IF EXISTS "Parents can create bookings" ON public.bookings;
CREATE POLICY "Parents can create bookings" ON public.bookings FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = parent_id
    AND public.has_role(auth.uid(), 'eltern'::public.app_role)
  );
