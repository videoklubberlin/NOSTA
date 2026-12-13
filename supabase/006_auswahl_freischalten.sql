-- NOSTA Update 6: Redaktion von Hand freischalten (z. B. nach einem Stechen, das nicht geklappt hat).
-- Komplett im Supabase SQL Editor ausführen (darf auch mehrfach laufen). Vorher müssen Update 2 bis 5 gelaufen sein.
-- Freischalten für einen Tag:   insert into picker_overrides (day, grp, player) values ('2026-12-13', 'mellon', 'Nik') on conflict (day, grp) do update set player = excluded.player;
-- Freischaltung zurücknehmen:   delete from picker_overrides where day = '2026-12-13' and grp = 'mellon';

create table if not exists public.picker_overrides (
  day text not null,     -- der Tag der Runde (JJJJ-MM-TT), die ausgewählt wird
  grp text not null,
  player text not null,
  created_at timestamptz not null default now(),
  primary key (day, grp)
);
alter table public.picker_overrides enable row level security;
revoke all on public.picker_overrides from anon, authenticated;

-- round_status: eine Freischaltung geht vor allen anderen Regeln
create or replace function public.round_status(p_date date, p_group text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  prev_s text := to_char(p_date - 1, 'YYYY-MM-DD');
  prev_picker text;
  forced text;
  fin_count int;
  members int;
  top int;
  tied text[];
  tb record;
  best int;
  winners text[];
begin
  select picked_by into prev_picker from days where day = prev_s and grp = p_group;
  select player into forced from picker_overrides where day = to_char(p_date, 'YYYY-MM-DD') and grp = p_group;
  if forced is not null then
    return jsonb_build_object('state', 'picker', 'pickers', jsonb_build_array(forced), 'skipped', prev_picker, 'override', true);
  end if;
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

-- save_selection: Freigeschaltete dürfen auch dann noch auswählen, wenn heute schon jemand gespielt hat
-- (wer schon gespielt hat, behält seine Runde)
create or replace function public.save_selection(p_player text, p_pass text, p_group text, p_date text, p_ids text[], p_custom jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  is_admin boolean;
  st jsonb;
  is_picker boolean;
begin
  if not check_login(p_player, p_pass) then raise exception 'Falsches Passwort'; end if;
  if not in_group(p_player, p_group) then raise exception 'Nicht in dieser Gruppe'; end if;
  if p_date !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Ungültiger Tag'; end if;
  if p_ids is not null and (array_length(p_ids, 1) is null or array_length(p_ids, 1) > 15) then raise exception 'Bitte 1 bis 15 Personen auswählen'; end if;
  select editor into is_admin from players where player = p_player;
  st := round_status(p_date::date, p_group);
  is_picker := coalesce((st->'pickers') ? p_player, false)
               and (coalesce((st->>'override')::boolean, false) or not exists (select 1 from results where day = p_date and grp = p_group));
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

-- Jetzt: Nik wählt die Runde für den 13.12. aus
insert into public.picker_overrides (day, grp, player) values ('2026-12-13', 'mellon', 'Nik')
on conflict (day, grp) do update set player = excluded.player;

-- Kontrolle: hier sollte "pickers": ["Nik"] stehen
select public.round_status('2026-12-13', 'mellon');
