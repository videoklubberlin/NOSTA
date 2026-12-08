-- NOSTA Update 4: Testmodus für Robin (Admin) löscht das eigene Tagesergebnis auch in der Datenbank.
-- Komplett im Supabase SQL Editor ausführen (darf auch mehrfach laufen).

-- Robins Testrunde von heute löschen
delete from public.results where day = '2026-12-08' and grp = 'mellon' and player = 'Robin';

create or replace function public.delete_my_result(p_player text, p_pass text, p_group text, p_day text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not check_login(p_player, p_pass) then raise exception 'Falsches Passwort'; end if;
  if not exists (select 1 from players where player = p_player and editor) then raise exception 'Nur für Admins'; end if;
  delete from results where day = p_day and grp = p_group and player = p_player;
end;
$$;
revoke execute on function public.delete_my_result(text, text, text, text) from public;
grant execute on function public.delete_my_result(text, text, text, text) to anon, authenticated;
