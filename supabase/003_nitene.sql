-- NOSTA Update 3: Gruppe NITENE (Niklas, Theresa, Nele). Nele spielt zusätzlich in LUSANE.
-- Komplett im Supabase SQL Editor ausführen (darf auch mehrfach laufen). Vorher muss Update 2 gelaufen sein.
insert into public.players (player, pass_hashes, editor, groups) values
  ('Niklas',  array['7f503d710aa9b2b0e46c4a6057b50760ecb9d0a0383fcf4a5d14a443bd5a0334','f3af578b67d507af82f18c343678d20f793332c58df6fa693045f59c2c722337'], false, '{nitene}'),
  ('Theresa', array['7f503d710aa9b2b0e46c4a6057b50760ecb9d0a0383fcf4a5d14a443bd5a0334','f3af578b67d507af82f18c343678d20f793332c58df6fa693045f59c2c722337'], false, '{nitene}')
on conflict (player) do update set pass_hashes = excluded.pass_hashes, groups = excluded.groups;
update public.players set groups = '{lusanero,nitene}' where player = 'Nele';
