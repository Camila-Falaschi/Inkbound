-- Migração 15: notas ligadas a capítulos, personagens, eventos e lugares (etapa N2).
--
-- Como as ligações dos eventos (migrações 11 e 13): uma nota pode ter vários de cada,
-- na ordem em que foram ligados. Se o ligado for para a lixeira, a ligação fica
-- guardada e some da tela; volta junto com ele.

CREATE TABLE note_chapter (
  note_id    TEXT NOT NULL REFERENCES note (id) ON DELETE CASCADE,
  chapter_id TEXT NOT NULL REFERENCES manuscript_item (id) ON DELETE CASCADE,
  position   INTEGER NOT NULL,
  PRIMARY KEY (note_id, chapter_id)
) STRICT;

CREATE TABLE note_character (
  note_id      TEXT NOT NULL REFERENCES note (id) ON DELETE CASCADE,
  character_id TEXT NOT NULL REFERENCES character (id) ON DELETE CASCADE,
  position     INTEGER NOT NULL,
  PRIMARY KEY (note_id, character_id)
) STRICT;

CREATE TABLE note_event (
  note_id  TEXT NOT NULL REFERENCES note (id) ON DELETE CASCADE,
  event_id TEXT NOT NULL REFERENCES timeline_event (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  PRIMARY KEY (note_id, event_id)
) STRICT;

CREATE TABLE note_place (
  note_id  TEXT NOT NULL REFERENCES note (id) ON DELETE CASCADE,
  place_id TEXT NOT NULL REFERENCES place (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  PRIMARY KEY (note_id, place_id)
) STRICT;
