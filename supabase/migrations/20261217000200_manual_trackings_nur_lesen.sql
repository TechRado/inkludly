-- #114: manual_trackings nur noch lesen.
-- Die Einsatz-Nacherfassung ist seit #11 aus der App entfernt. Kein Code
-- schreibt mehr in diese Tabelle. Die alten Policies erlaubten trotzdem:
--   - Eltern und Sitter ändern jede Spalte, auch die Bestätigung der
--     anderen Seite (UPDATE ohne WITH CHECK, kein Trigger).
--   - Sitter legen Einträge mit beliebiger parent_id an.
-- Statt die Policies zu flicken, nehmen wir Eltern und Sittern das Schreiben
-- ganz. Lesen der eigenen Einträge bleibt. Kommt die Nacherfassung zurück,
-- braucht sie eigene Regeln (eigene Bestätigung nur über eine Funktion).
-- Ändert keine Daten. Wiederholbar.

DROP POLICY IF EXISTS "Parents can insert trackings" ON public.manual_trackings;
DROP POLICY IF EXISTS "Sitters can insert trackings" ON public.manual_trackings;
DROP POLICY IF EXISTS "Parents can update own trackings" ON public.manual_trackings;
DROP POLICY IF EXISTS "Sitters can update own trackings" ON public.manual_trackings;

-- Zweite Sperre neben RLS: auch ohne Policy kein Schreibrecht für Clients.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.manual_trackings FROM PUBLIC, anon, authenticated;
