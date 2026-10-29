-- Migração 4 do banco da biblioteca: fragmentos do Commonplace anexados às seeds.
-- Anexar é só uma ligação: o fragmento continua no Commonplace, e o mesmo fragmento
-- pode estar em mais de uma seed. Fragmento na lixeira não aparece na seed, mas a
-- ligação fica: se a exclusão for desfeita, ele volta para a seed.

-- Quais fragmentos cada seed tem, na ordem em que foram anexados.
-- ON DELETE CASCADE: se a seed ou o fragmento for apagado de verdade, a ligação vai junto.
CREATE TABLE seed_fragment (
  seed_id     TEXT    NOT NULL REFERENCES seed (id) ON DELETE CASCADE,
  fragment_id TEXT    NOT NULL REFERENCES fragment (id) ON DELETE CASCADE,
  position    INTEGER NOT NULL CHECK (position >= 0),
  PRIMARY KEY (seed_id, fragment_id)
) STRICT;

-- Índice: deixa rápido achar as seeds de um fragmento.
CREATE INDEX seed_fragment_by_fragment ON seed_fragment (fragment_id);
