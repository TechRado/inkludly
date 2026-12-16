-- Audit-Abfragen 5.3c, 5.10 und 5.11 aus dem Sicherheitsbericht (15.12.2026).
-- Nur SELECT. Nicht ausführen, nicht gegen die Live-Datenbank anwenden.
-- Ergebnisse mit Personenbezug nicht weitergeben. 5.3c liest Funktions- und Triggerdefinitionen.

-- 5.3c Rollenvergabe bei Signup
select tgname, pg_get_triggerdef(t.oid)
from pg_trigger t
where tgrelid = 'auth.users'::regclass
  and not tgisinternal;

select pg_get_functiondef('public.handle_new_user'::regproc);

select p.proname
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and pg_get_functiondef(p.oid) ilike '%user_roles%'
  and pg_get_functiondef(p.oid) ilike '%raw_user_meta_data%';

-- 5.10 Hinweise auf Selbst-Verifizierung
select verification_status, is_verified, is_highlighted, count(*)
from public.sitter_profiles
group by 1, 2, 3;

select sp.id, sp.verification_status, sp.is_verified
from public.sitter_profiles sp
where (sp.is_verified or sp.verification_status = 'manual_approved')
  and not exists (
    select 1
    from public.sitter_verifications v
    where v.sitter_profile_id = sp.id
      and v.verified_by is not null
  );

select count(*) as ki_kompetenzen_ohne_dokument
from public.sitter_care_competencies c
where c.is_ai_verified
  and not exists (
    select 1
    from public.sitter_documents d
    where d.sitter_profile_id = c.sitter_profile_id
  );

-- 5.11 Auffällige Buchungen und Bewertungen
select count(*) as completed_ohne_ablauf
from public.bookings
where status = 'completed'
  and actual_start is null
  and sitter_started_at is null
  and parent_confirmed_at is null;

select r.id, r.created_at, b.status, b.created_at as buchung_erstellt, b.updated_at
from public.reviews r
join public.bookings b on b.id = r.booking_id
where b.sitter_confirmed_at is null
   or b.created_at > r.created_at - interval '5 minutes';
