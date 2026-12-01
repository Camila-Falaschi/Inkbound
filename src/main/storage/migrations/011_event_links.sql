-- Migração 11: eventos da linha do tempo ligados a personagens e capítulos (etapa T2a).
--
-- Um evento pode ter vários personagens e vários capítulos, na ordem do painel. Se o
-- personagem (ou o capítulo) for para a lixeira, a ligação fica guardada e some da
-- tela; volta junto com ele.

CREATE TABLE event_character (
  event_id     TEXT NOT NULL REFERENCES timeline_event (id) ON DELETE CASCADE,
  character_id TEXT NOT NULL REFERENCES character (id) ON DELETE CASCADE,
  position     INTEGER NOT NULL,
  PRIMARY KEY (event_id, character_id)
) STRICT;

-- Índice: deixa rápida a busca "eventos deste personagem" (vista "Por personagem").
CREATE INDEX event_character_by_character ON event_character (character_id);

CREATE TABLE event_chapter (
  event_id   TEXT NOT NULL REFERENCES timeline_event (id) ON DELETE CASCADE,
  chapter_id TEXT NOT NULL REFERENCES manuscript_item (id) ON DELETE CASCADE,
  position   INTEGER NOT NULL,
  PRIMARY KEY (event_id, chapter_id)
) STRICT;
