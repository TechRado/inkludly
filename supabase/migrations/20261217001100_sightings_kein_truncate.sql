-- #90: TRUNCATE auf den Sichtvermerk-Tabellen entziehen.
-- Die Schutz-Trigger (protect_*_sighting) greifen pro Zeile. TRUNCATE feuert keine
-- Zeilen-Trigger und würde sie umgehen. Über die API ist TRUNCATE nicht erreichbar,
-- das Recht wird trotzdem entzogen. Der Tabellenbesitzer (postgres) behält es.

REVOKE TRUNCATE ON TABLE public.fuehrungszeugnis_sightings FROM PUBLIC;
REVOKE TRUNCATE ON TABLE public.sitter_nachweis_sightings FROM PUBLIC;

DO $$
DECLARE
  r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE TRUNCATE ON TABLE public.fuehrungszeugnis_sightings FROM %I', r);
      EXECUTE format('REVOKE TRUNCATE ON TABLE public.sitter_nachweis_sightings FROM %I', r);
    END IF;
  END LOOP;
END
$$;
