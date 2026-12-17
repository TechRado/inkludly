-- 08a: Vorab-Prüfung Postleitzahlen. NUR LESEN, ändert nichts.
-- Vor Datei 08 ausführen. Die neue Suche rechnet jede Entfernung über plz_geodata.
-- Fehlt eine PLZ dort, findet die Suche für diese Eltern niemanden.
-- Quelle: docs/deploy/20261216001000.md

SELECT
  (SELECT count(*) FROM public.plz_geodata) AS plz_mit_geodaten,
  (SELECT count(*)
     FROM public.sitter_profiles sp
     JOIN public.profiles p ON p.id = sp.profile_id
    WHERE p.is_blocked = false
      AND COALESCE(TRIM(p.postal_code), '') <> ''
      AND NOT EXISTS (SELECT 1 FROM public.plz_geodata g WHERE g.plz = TRIM(p.postal_code))
  ) AS sitter_ohne_geodaten,
  (SELECT count(*)
     FROM public.profiles p
    WHERE EXISTS (SELECT 1 FROM public.children c WHERE c.parent_id = p.user_id)
      AND COALESCE(TRIM(p.postal_code), '') <> ''
      AND NOT EXISTS (SELECT 1 FROM public.plz_geodata g WHERE g.plz = TRIM(p.postal_code))
  ) AS eltern_ohne_geodaten,
  (SELECT count(*)
     FROM public.profiles p
    WHERE EXISTS (SELECT 1 FROM public.children c WHERE c.parent_id = p.user_id)
      AND COALESCE(TRIM(p.postal_code), '') = ''
  ) AS eltern_ohne_plz,
  (
    (SELECT count(*) FROM public.plz_geodata) >= 8000
    AND NOT EXISTS (
      SELECT 1 FROM public.sitter_profiles sp
      JOIN public.profiles p ON p.id = sp.profile_id
      WHERE p.is_blocked = false
        AND COALESCE(TRIM(p.postal_code), '') <> ''
        AND NOT EXISTS (SELECT 1 FROM public.plz_geodata g WHERE g.plz = TRIM(p.postal_code)))
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE EXISTS (SELECT 1 FROM public.children c WHERE c.parent_id = p.user_id)
        AND COALESCE(TRIM(p.postal_code), '') <> ''
        AND NOT EXISTS (SELECT 1 FROM public.plz_geodata g WHERE g.plz = TRIM(p.postal_code)))
  ) AS ok;
