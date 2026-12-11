-- NOSTA Update 5: Merkt sich pro Spieler und Gruppe, welche Medaillen schon im Fenster gezeigt wurden.
-- So poppt jede Medaille nur einmal auf, auch nach Browser- oder Gerätewechsel.
-- Komplett im Supabase SQL Editor ausführen (darf auch mehrfach laufen).

create table if not exists public.badges_seen (
  player text not null,
  grp text not null,
  seen jsonb not null default '{}',     -- { medaille: Anzahl, die schon gezeigt wurde }
  saved_at timestamptz not null default now(),
  primary key (player, grp)
);
alter table public.badges_seen enable row level security;
revoke all on public.badges_seen from anon, authenticated;

create or replace function public.get_badges_seen(p_player text, p_pass text, p_group text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not check_login(p_player, p_pass) then raise exception 'Falsches Passwort'; end if;
  return coalesce((select seen from badges_seen where player = p_player and grp = p_group), '{}'::jsonb);
end;
$$;

-- Übernimmt pro Medaille immer den höheren Wert, damit nichts zweimal aufpoppt
create or replace function public.mark_badges_seen(p_player text, p_pass text, p_group text, p_seen jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare prev jsonb; merged jsonb;
begin
  if not check_login(p_player, p_pass) then raise exception 'Falsches Passwort'; end if;
  prev := coalesce((select seen from badges_seen where player = p_player and grp = p_group), '{}'::jsonb);
  select coalesce(jsonb_object_agg(k, greatest(coalesce((prev ->> k)::int, 0), coalesce((p_seen ->> k)::int, 0))), '{}'::jsonb)
    into merged
    from (select jsonb_object_keys(prev) union select jsonb_object_keys(p_seen)) as t(k);
  insert into badges_seen (player, grp, seen, saved_at) values (p_player, p_group, merged, now())
  on conflict (player, grp) do update set seen = excluded.seen, saved_at = now();
end;
$$;

revoke execute on function public.get_badges_seen(text, text, text) from public;
revoke execute on function public.mark_badges_seen(text, text, text, jsonb) from public;
grant execute on function public.get_badges_seen(text, text, text) to anon, authenticated;
grant execute on function public.mark_badges_seen(text, text, text, jsonb) to anon, authenticated;
