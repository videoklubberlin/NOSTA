-- NOSTA Update 6: Nachholrunden. Ein einmaliger Link (/?nachholen=CODE) lässt einen Spieler eine verpasste Runde nachspielen.
-- Der Link braucht kein Passwort. Sobald die Runde fertig gespielt ist, nimmt der Server nichts mehr an.
-- Komplett im Supabase SQL Editor ausführen (darf auch mehrfach laufen).

create table if not exists public.catchups (
  token text primary key,
  player text not null,
  grp text not null,
  day text not null,                    -- JJJJ-MM-TT, die verpasste Runde
  created_at timestamptz not null default now()
);
alter table public.catchups enable row level security;
revoke all on public.catchups from anon, authenticated;

-- Niklas und Theresa holen den 10.12.2026 in NITENERO nach
insert into public.catchups (token, player, grp, day) values
  ('dd8631802134', 'Niklas',  'nitene', '2026-12-10'),
  ('8fb4646d1741', 'Theresa', 'nitene', '2026-12-10')
on conflict (token) do nothing;

-- Was gehört zu diesem Link? Dazu der bisherige Stand (falls schon angefangen) und die Personen, die die anderen an dem Tag hatten.
create or replace function public.catchup_info(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c record; mine jsonb; ppl jsonb;
begin
  select * into c from catchups where token = p_token;
  if not found then return null; end if;
  select data into mine from results where day = c.day and grp = c.grp and player = c.player;
  select data->'people' into ppl from results
    where day = c.day and grp = c.grp and player <> c.player and jsonb_array_length(coalesce(data->'people', '[]')) > 0
    order by saved_at limit 1;
  return jsonb_build_object('player', c.player, 'group', c.grp, 'day', c.day,
    'done', coalesce((mine->>'finished')::boolean, false), 'result', mine, 'people', ppl);
end;
$$;

-- Speichert den Stand der Nachholrunde. Geht nur, solange die Runde noch nicht fertig ist.
create or replace function public.save_catchup(p_token text, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare c record;
begin
  select * into c from catchups where token = p_token;
  if not found then raise exception 'Unbekannter Link'; end if;
  if exists (select 1 from results where day = c.day and grp = c.grp and player = c.player
             and coalesce((data->>'finished')::boolean, false)) then
    raise exception 'Schon gespielt';
  end if;
  insert into results (day, grp, player, data, saved_at)
  values (c.day, c.grp, c.player,
    p_data || jsonb_build_object('day', c.day, 'player', c.player, 'group', c.grp, 'catchup', true), now())
  on conflict (day, grp, player) do update set data = excluded.data, saved_at = now();
end;
$$;

revoke execute on function public.catchup_info(text) from public;
revoke execute on function public.save_catchup(text, jsonb) from public;
grant execute on function public.catchup_info(text) to anon, authenticated;
grant execute on function public.save_catchup(text, jsonb) to anon, authenticated;

-- Kontrolle: die beiden Links und ob schon etwas für den 10.12. gespeichert ist
select c.player, 'https://nosta-theta.vercel.app/?nachholen=' || c.token as link,
       r.data->'finished' as fertig, r.data->'total' as punkte
from catchups c left join results r on r.day = c.day and r.grp = c.grp and r.player = c.player
order by c.player;
