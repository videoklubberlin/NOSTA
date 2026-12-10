-- NOSTA: Matti heißt jetzt Mathi. Benennt den Spieler überall in der Datenbank um.
-- Im Supabase SQL Editor komplett ausführen. Darf auch mehrmals laufen.
begin;
insert into public.players (player, pass_hashes, editor, groups)
  select 'Mathi', pass_hashes, editor, groups from public.players where player = 'Matti'
  on conflict (player) do nothing;
update public.results set player = 'Mathi', data = jsonb_set(data, '{player}', '"Mathi"')
  where player = 'Matti';
update public.days set picked_by = 'Mathi' where picked_by = 'Matti';
update public.tiebreaks set guesses = (guesses - 'Matti') || jsonb_build_object('Mathi', guesses->'Matti')
  where guesses ? 'Matti';
delete from public.players where player = 'Matti';
commit;

-- Kontrolle
select player, groups from public.players where 'wohnzimmer' = any (groups);
