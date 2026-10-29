-- Migração 3 do banco da biblioteca: humores das Story Seeds.
-- É a mesma lista de humores do Commonplace (tabela mood, da migração 2).

-- Quais humores cada seed tem, na ordem em que foram escritos.
-- ON DELETE CASCADE: se uma seed for apagada de verdade, as ligações vão junto.
CREATE TABLE seed_mood (
  seed_id  TEXT    NOT NULL REFERENCES seed (id) ON DELETE CASCADE,
  mood_id  INTEGER NOT NULL REFERENCES mood (id),
  position INTEGER NOT NULL CHECK (position >= 0),
  PRIMARY KEY (seed_id, mood_id)
) STRICT;

-- Índice: deixa rápido contar quantas seeds usam cada humor.
CREATE INDEX seed_mood_by_mood ON seed_mood (mood_id);
