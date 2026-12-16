-- Testdaten nur für den lokalen Supabase-Stack (`supabase start` / CI).
-- Wird nicht gegen das Live-Projekt ausgeführt.
insert into public.beta_invites (code, max_uses, note)
values
  ('E2E-PARENT', 1000, 'Lokale CI: Registrierung Eltern'),
  ('E2E-SITTER', 1000, 'Lokale CI: Registrierung Sitter')
on conflict (code) do update
set
  max_uses = excluded.max_uses,
  is_active = true,
  used_count = 0,
  expires_at = null;

-- Lokale Defaults entziehen neuen Funktionen manchmal EXECUTE.
-- Die App ruft diese RPCs aus dem Browser auf.
grant execute on function public.get_matching_sitters(text, text[], text, text[], boolean, boolean) to anon, authenticated;
grant execute on function public.get_own_sitter_profile_id(uuid) to anon, authenticated;
