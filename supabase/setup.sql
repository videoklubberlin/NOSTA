-- NOSTA: einmal komplett im Supabase SQL Editor ausführen.

-- Tabellen
create table if not exists public.days (
  day text primary key,                 -- MM-TT, z.B. 12-24
  ids text[] not null default '{}',
  custom jsonb not null default '[]',
  saved_at timestamptz not null default now()
);
create table if not exists public.results (
  day text not null,                    -- JJJJ-MM-TT
  player text not null,
  data jsonb not null,
  saved_at timestamptz not null default now(),
  primary key (day, player)
);
create table if not exists public.players (
  player text primary key,
  pass_hashes text[] not null,          -- SHA-256 der Passwörter, nicht lesbar von außen
  editor boolean not null default false
);

alter table public.days enable row level security;
alter table public.results enable row level security;
alter table public.players enable row level security;

-- Lesen dürfen alle mit dem Link, Schreiben nur über die Funktionen unten
drop policy if exists "days lesen" on public.days;
create policy "days lesen" on public.days for select to anon, authenticated using (true);
drop policy if exists "results lesen" on public.results;
create policy "results lesen" on public.results for select to anon, authenticated using (true);
grant select on public.days, public.results to anon, authenticated;
revoke all on public.players from anon, authenticated;

insert into public.players (player, pass_hashes, editor) values
  ('Robin', array['b238915848b22427b1251efd7e9cc9624f205bb49621e50db4abc27d1624c5a5','9d58f87f267cb13eb2464fd2f088df123f9c08d1f5bff536f5465fed102d4322'], true),
  ('Nik',   array['b238915848b22427b1251efd7e9cc9624f205bb49621e50db4abc27d1624c5a5','9d58f87f267cb13eb2464fd2f088df123f9c08d1f5bff536f5465fed102d4322'], false),
  ('Flo',   array['bf62fc4ae6def1face63f8619811b11530efe913279f27744c66f8b6cd5a4cb2'], false)
on conflict (player) do update set pass_hashes = excluded.pass_hashes, editor = excluded.editor;

-- Passwort prüfen
create or replace function public.check_login(p_player text, p_pass text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from players
    where player = p_player
      and encode(sha256(convert_to(coalesce(p_pass, ''), 'UTF8')), 'hex') = any (pass_hashes)
  );
$$;

-- Ergebnis eines Spielers speichern
create or replace function public.save_result(p_player text, p_pass text, p_day text, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not check_login(p_player, p_pass) then raise exception 'Falsches Passwort'; end if;
  if p_day !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Ungültiger Tag'; end if;
  insert into results (day, player, data, saved_at)
  values (p_day, p_player, jsonb_set(p_data, '{player}', to_jsonb(p_player)), now())
  on conflict (day, player) do update set data = excluded.data, saved_at = now();
end;
$$;

-- Tagesauswahl der Redaktion speichern (nur Redaktion). p_ids = null setzt den Tag auf automatisch zurück.
create or replace function public.save_selection(p_player text, p_pass text, p_day text, p_ids text[], p_custom jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not check_login(p_player, p_pass) then raise exception 'Falsches Passwort'; end if;
  if not exists (select 1 from players where player = p_player and editor) then raise exception 'Keine Redaktionsrechte'; end if;
  if p_ids is null then
    delete from days where day = p_day;
  else
    insert into days (day, ids, custom, saved_at) values (p_day, p_ids, coalesce(p_custom, '[]'::jsonb), now())
    on conflict (day) do update set ids = excluded.ids, custom = excluded.custom, saved_at = now();
  end if;
end;
$$;

revoke execute on function public.check_login(text, text) from public;
revoke execute on function public.save_result(text, text, text, jsonb) from public;
revoke execute on function public.save_selection(text, text, text, text[], jsonb) from public;
grant execute on function public.check_login(text, text) to anon, authenticated;
grant execute on function public.save_result(text, text, text, jsonb) to anon, authenticated;
grant execute on function public.save_selection(text, text, text, text[], jsonb) to anon, authenticated;
