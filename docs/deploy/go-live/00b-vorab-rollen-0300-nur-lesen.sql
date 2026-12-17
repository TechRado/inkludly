-- Datei 00b. Nur lesen. Pflicht, bevor Datei 0300 läuft. #8 ist gemergt.
-- Besonders: fremde Trigger auf auth.users. Diese Datei ändert nichts.
-- Eine Tabelle mit den Spalten abschnitt, name, detail.
-- Das Ergebnis enthält E-Mail-Adressen. Nur an die Prüfung schicken.
-- Nicht in GitHub schreiben. Nicht in den Lovable-Chat kleben.
-- Bei einer Fehlermeldung: STOPP. Nicht noch einmal ausführen. Den Text schicken.

WITH trigger_zeilen AS (
  SELECT
    'trigger'::text AS abschnitt,
    (n.nspname || '.' || c.relname || ' / ' || t.tgname) AS name,
    (
      CASE
        WHEN (t.tgtype::int & 64) = 64 THEN 'INSTEAD OF'
        WHEN (t.tgtype::int & 2) = 2 THEN 'BEFORE'
        ELSE 'AFTER'
      END
      || ' '
      || concat_ws(
        '+',
        CASE WHEN (t.tgtype::int & 4) = 4 THEN 'INSERT' END,
        CASE WHEN (t.tgtype::int & 16) = 16 THEN 'UPDATE' END,
        CASE WHEN (t.tgtype::int & 8) = 8 THEN 'DELETE' END,
        CASE WHEN (t.tgtype::int & 32) = 32 THEN 'TRUNCATE' END
      )
      || ' -> '
      || pn.nspname || '.' || p.proname
    ) AS detail
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_proc p ON p.oid = t.tgfoid
  JOIN pg_namespace pn ON pn.oid = p.pronamespace
  WHERE NOT t.tgisinternal
    AND (
      (n.nspname = 'public' AND c.relname = 'user_roles')
      OR (n.nspname = 'auth' AND c.relname = 'users')
    )
),
funktion_zeilen AS (
  SELECT
    'funktion_schreibt_rollen'::text AS abschnitt,
    (n.nspname || '.' || p.proname) AS name,
    'schreibt user_roles per insert, update, delete oder dynamischem SQL'::text AS detail
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE p.prokind IN ('f', 'p')
    AND p.prosrc ~* 'user_roles'
    AND (
      p.prosrc ~* '(insert[[:space:]]+into|update([[:space:]]+only)?|delete[[:space:]]+from)[[:space:]]+("?public"?[[:space:]]*\.)?("user_roles"|user_roles)([^[:alnum:]_]|$)'
      OR (
        p.prosrc ~* '(execute|format[[:space:]]*\()'
        AND p.prosrc ~* '(^|[^[:alnum:]_])(insert|update|delete)([^[:alnum:]_]|$)'
        AND p.prosrc ~* '("user_roles"|user_roles)([^[:alnum:]_]|$)'
      )
    )
),
rule_zeilen AS (
  SELECT
    'rule'::text AS abschnitt,
    (schemaname || '.' || tablename || ' / ' || rulename) AS name,
    left(definition, 180) AS detail
  FROM pg_rules
  WHERE schemaname = 'public'
    AND tablename = 'user_roles'
),
view_zeilen AS (
  SELECT
    'view'::text AS abschnitt,
    (view_schema || '.' || view_name) AS name,
    'Sicht, die user_roles benutzt'::text AS detail
  FROM information_schema.view_table_usage
  WHERE table_schema = 'public'
    AND table_name = 'user_roles'
),
matview_zeilen AS (
  SELECT
    'matview'::text AS abschnitt,
    (schemaname || '.' || matviewname) AS name,
    'materialisierte Sicht, Definition enthält user_roles'::text AS detail
  FROM pg_matviews
  WHERE definition ~* '("user_roles"|user_roles)([^[:alnum:]_]|$)'
),
admin_zeilen AS (
  SELECT
    'admin'::text AS abschnitt,
    coalesce(u.email, '(ohne E-Mail)') AS name,
    (
      ur.user_id::text
      || ' | Rolle seit '
      || ur.created_at::text
      || ' | Konto seit '
      || u.created_at::text
    ) AS detail
  FROM public.user_roles ur
  JOIN auth.users u ON u.id = ur.user_id
  WHERE ur.role = 'admin'::public.app_role
),
mehrere_zeilen AS (
  SELECT
    'mehrere_rollen'::text AS abschnitt,
    coalesce(u.email, '(ohne E-Mail)') AS name,
    (
      ur.user_id::text
      || ' | '
      || string_agg(ur.role::text, ', ' ORDER BY ur.role::text)
      || ' | Anzahl '
      || count(*)::text
    ) AS detail
  FROM public.user_roles ur
  JOIN auth.users u ON u.id = ur.user_id
  GROUP BY ur.user_id, u.email
  HAVING count(*) > 1
)
SELECT abschnitt, name, detail FROM trigger_zeilen
UNION ALL
SELECT abschnitt, name, detail FROM funktion_zeilen
UNION ALL
SELECT abschnitt, name, detail FROM rule_zeilen
UNION ALL
SELECT abschnitt, name, detail FROM view_zeilen
UNION ALL
SELECT abschnitt, name, detail FROM matview_zeilen
UNION ALL
SELECT abschnitt, name, detail FROM admin_zeilen
UNION ALL
SELECT 'admin', 'keine', 'kein Konto mit Rolle admin'
WHERE NOT EXISTS (SELECT 1 FROM admin_zeilen)
UNION ALL
SELECT abschnitt, name, detail FROM mehrere_zeilen
UNION ALL
SELECT 'mehrere_rollen', 'keine', 'kein Konto mit mehr als einer Rolle'
WHERE NOT EXISTS (SELECT 1 FROM mehrere_zeilen)
ORDER BY 1, 2;
