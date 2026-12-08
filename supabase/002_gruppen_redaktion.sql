-- NOSTA Update 2: Gruppen (MELLON 2000, LUSANERO), neue Spieler,
-- Redaktion für den Tagessieger und Stechen bei Gleichstand.
-- Einmal komplett im Supabase SQL Editor ausführen. Vorhandene Ergebnisse bleiben erhalten (Gruppe MELLON 2000).

-- Spieler und Gruppen
alter table public.players add column if not exists groups text[] not null default '{mellon}';
insert into public.players (player, pass_hashes, editor, groups) values
  ('Lukas',   array['628c0cd262e63b2d3719fefa4974c5fa62e191c066c30fd20216e085a26eca44'], false, '{lusanero}'),
  ('Sabrina', array['fbbbc9228ea184256d65a5a8f0a3b5a43b9245ed8811bb03df717e85b1921732'], false, '{lusanero}'),
  ('Nele',    array['7f503d710aa9b2b0e46c4a6057b50760ecb9d0a0383fcf4a5d14a443bd5a0334','f3af578b67d507af82f18c343678d20f793332c58df6fa693045f59c2c722337'], false, '{lusanero}')
on conflict (player) do update set pass_hashes = excluded.pass_hashes, groups = excluded.groups;
update public.players set groups = '{mellon,lusanero}' where player = 'Robin';
update public.players set groups = '{mellon}' where player in ('Nik', 'Flo');

create or replace function public.in_group(p_player text, p_group text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from players where player = p_player and p_group = any (groups));
$$;

-- Ergebnisse pro Gruppe
alter table public.results add column if not exists grp text not null default 'mellon';
alter table public.results drop constraint if exists results_pkey;
alter table public.results add primary key (day, grp, player);

-- Tagesauswahl pro Gruppe, mit vollem Datum (JJJJ-MM-TT) und wer sie gemacht hat
alter table public.days add column if not exists picked_by text;
alter table public.days add column if not exists grp text not null default 'mellon';
update public.days
  set day = (case when day >= '07-01' then '2026-' else '2027-' end) || day
  where day ~ '^\d{2}-\d{2}$';
alter table public.days drop constraint if exists days_pkey;
alter table public.days add primary key (day, grp);

-- Stechen: eine Person, je ein Tipp pro Spieler. Von außen nicht lesbar (Lösung gibt round_status erst am Ende heraus).
create table if not exists public.tiebreaks (
  day text not null,                    -- der Tag, an dem es den Gleichstand gab
  grp text not null,
  person jsonb not null,                -- {id, name, desc, birth, death, age}
  guesses jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (day, grp)
);
alter table public.tiebreaks enable row level security;
revoke all on public.tiebreaks from anon, authenticated;

-- Ergebnis speichern (jetzt mit Gruppe)
drop function if exists public.save_result(text, text, text, jsonb);
create or replace function public.save_result(p_player text, p_pass text, p_group text, p_day text, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not check_login(p_player, p_pass) then raise exception 'Falsches Passwort'; end if;
  if not in_group(p_player, p_group) then raise exception 'Nicht in dieser Gruppe'; end if;
  if p_day !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Ungültiger Tag'; end if;
  insert into results (day, grp, player, data, saved_at)
  values (p_day, p_group, p_player, jsonb_set(jsonb_set(p_data, '{player}', to_jsonb(p_player)), '{group}', to_jsonb(p_group)), now())
  on conflict (day, grp, player) do update set data = excluded.data, saved_at = now();
end;
$$;

-- Wer stellt die Runde für p_date zusammen? Grundlage ist das Ergebnis der Gruppe vom Vortag.
drop function if exists public.round_status(date);
create or replace function public.round_status(p_date date, p_group text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  prev_s text := to_char(p_date - 1, 'YYYY-MM-DD');
  prev_picker text;
  fin_count int;
  members int;
  top int;
  tied text[];
  tb record;
  best int;
  winners text[];
begin
  select picked_by into prev_picker from days where day = prev_s and grp = p_group;
  select count(*) into members from players where p_group = any (groups);
  select count(*) into fin_count from results where day = prev_s and grp = p_group and coalesce((data->>'finished')::boolean, false);
  if not ((p_date - 1) < (now() at time zone 'Europe/Berlin')::date or fin_count >= members) then
    return jsonb_build_object('state', 'open', 'skipped', prev_picker);
  end if;
  select max((data->>'total')::int) into top from results where day = prev_s and grp = p_group and player is distinct from prev_picker;
  if top is null then
    return jsonb_build_object('state', 'none', 'skipped', prev_picker);
  end if;
  select array_agg(player order by player) into tied
    from results where day = prev_s and grp = p_group and player is distinct from prev_picker and (data->>'total')::int = top;
  if array_length(tied, 1) = 1 then
    return jsonb_build_object('state', 'picker', 'pickers', to_jsonb(tied), 'skipped', prev_picker);
  end if;
  select * into tb from tiebreaks where day = prev_s and grp = p_group;
  if not found then
    return jsonb_build_object('state', 'tie', 'tied', to_jsonb(tied), 'skipped', prev_picker, 'day', prev_s);
  end if;
  if not (select bool_and(tb.guesses ? t) from unnest(tied) t) then
    return jsonb_build_object('state', 'tie', 'tied', to_jsonb(tied), 'skipped', prev_picker, 'day', prev_s,
      'person', tb.person - 'age' - 'birth' - 'death', 'guessed', (select coalesce(jsonb_agg(k), '[]'::jsonb) from jsonb_object_keys(tb.guesses) k));
  end if;
  select min(abs(coalesce((tb.guesses->>t)::int, 9999) - (tb.person->>'age')::int)) into best from unnest(tied) t;
  select array_agg(t order by t) into winners from unnest(tied) t
    where abs(coalesce((tb.guesses->>t)::int, 9999) - (tb.person->>'age')::int) = best;
  return jsonb_build_object('state', 'picker', 'pickers', to_jsonb(winners), 'skipped', prev_picker, 'day', prev_s,
    'tiebreak', jsonb_build_object('person', tb.person, 'guesses', tb.guesses, 'tied', to_jsonb(tied)));
end;
$$;

-- Tagesauswahl speichern: Admin (Robin) immer, sonst der Gewinner des Vortags, solange in der Gruppe noch niemand gespielt hat.
drop function if exists public.save_selection(text, text, text, text[], jsonb);
create or replace function public.save_selection(p_player text, p_pass text, p_group text, p_date text, p_ids text[], p_custom jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  is_admin boolean;
  is_picker boolean;
begin
  if not check_login(p_player, p_pass) then raise exception 'Falsches Passwort'; end if;
  if not in_group(p_player, p_group) then raise exception 'Nicht in dieser Gruppe'; end if;
  if p_date !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Ungültiger Tag'; end if;
  if p_ids is not null and (array_length(p_ids, 1) is null or array_length(p_ids, 1) > 15) then raise exception 'Bitte 1 bis 15 Personen auswählen'; end if;
  select editor into is_admin from players where player = p_player;
  is_picker := coalesce((round_status(p_date::date, p_group)->'pickers') ? p_player, false)
               and not exists (select 1 from results where day = p_date and grp = p_group);
  if not (coalesce(is_admin, false) or is_picker) then raise exception 'Keine Redaktionsrechte für diesen Tag'; end if;
  if p_ids is null then
    delete from days where day = p_date and grp = p_group;
  else
    insert into days (day, grp, ids, custom, saved_at, picked_by)
    values (p_date, p_group, p_ids, coalesce(p_custom, '[]'::jsonb), now(), case when is_picker then p_player end)
    on conflict (day, grp) do update set ids = excluded.ids, custom = excluded.custom, saved_at = now(),
      picked_by = case when is_picker then p_player else days.picked_by end;
  end if;
end;
$$;

-- Stechen starten (legt die Person fest, nur einmal) und tippen (nur einmal pro Spieler)
create or replace function public.start_tiebreak(p_player text, p_pass text, p_group text, p_day text, p_person jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare st jsonb := round_status(p_day::date + 1, p_group);
begin
  if not check_login(p_player, p_pass) then raise exception 'Falsches Passwort'; end if;
  if st->>'state' <> 'tie' or not ((st->'tied') ? p_player) then raise exception 'Kein Stechen'; end if;
  insert into tiebreaks (day, grp, person) values (p_day, p_group, p_person) on conflict (day, grp) do nothing;
end;
$$;

create or replace function public.tiebreak_guess(p_player text, p_pass text, p_group text, p_day text, p_age int)
returns void language plpgsql security definer set search_path = public as $$
declare st jsonb := round_status(p_day::date + 1, p_group);
begin
  if not check_login(p_player, p_pass) then raise exception 'Falsches Passwort'; end if;
  if not ((st->'tied') ? p_player) then raise exception 'Kein Stechen'; end if;
  update tiebreaks set guesses = guesses || jsonb_build_object(p_player, p_age)
    where day = p_day and grp = p_group and not (guesses ? p_player);
end;
$$;

revoke execute on function public.in_group(text, text) from public;
revoke execute on function public.save_result(text, text, text, text, jsonb) from public;
revoke execute on function public.round_status(date, text) from public;
revoke execute on function public.save_selection(text, text, text, text, text[], jsonb) from public;
revoke execute on function public.start_tiebreak(text, text, text, text, jsonb) from public;
revoke execute on function public.tiebreak_guess(text, text, text, text, int) from public;
grant execute on function public.save_result(text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.round_status(date, text) to anon, authenticated;
grant execute on function public.save_selection(text, text, text, text, text[], jsonb) to anon, authenticated;
grant execute on function public.start_tiebreak(text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.tiebreak_guess(text, text, text, text, int) to anon, authenticated;
