-- Migração 13: eventos da linha do tempo ligados a lugares (etapa L1b).
--
-- Como as ligações com personagens e capítulos (migração 11): um evento pode ter vários
-- lugares, na ordem do painel. Se o lugar for para a lixeira, a ligação fica guardada e
-- some da tela; volta junto com ele.

CREATE TABLE event_place (
  event_id TEXT NOT NULL REFERENCES timeline_event (id) ON DELETE CASCADE,
  place_id TEXT NOT NULL REFERENCES place (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  PRIMARY KEY (event_id, place_id)
) STRICT;

-- Índice: deixa rápida a busca "eventos deste lugar" (a seção "Eventos aqui" da ficha).
CREATE INDEX event_place_by_place ON event_place (place_id);
