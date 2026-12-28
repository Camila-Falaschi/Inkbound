-- Migração 10 do banco da biblioteca (2026-12-28, ajuste 42):
--
-- As tags e o título dos fragmentos do Commonplace. Só acrescenta: os fragmentos que já
-- existem ficam como estavam, sem título e sem tag.
-- (Os humores, da migração 2, são outra coisa e continuam guardados como estavam.)

-- O título é opcional: vazio = sem título.
ALTER TABLE fragment ADD COLUMN title TEXT NOT NULL DEFAULT '';

-- name: como ela escreveu ("Orientações"). name_key: o mesmo nome em minúsculas e sem
-- acentos ("orientacoes"), arrumado pelo app (tagKey), para não haver duas tags iguais.
-- Excluir uma tag é lixeira (deleted_at), com Desfazer: as ligações com os fragmentos ficam.
CREATE TABLE tag (
  id         INTEGER NOT NULL PRIMARY KEY, -- número criado pelo SQLite; também é a ordem da lista
  name       TEXT    NOT NULL CHECK (trim(name) <> '' AND length(name) <= 30),
  name_key   TEXT    NOT NULL CHECK (name_key <> ''),
  created_at TEXT    NOT NULL,
  deleted_at TEXT
) STRICT;

-- Duas tags fora da lixeira nunca têm o mesmo nome.
CREATE UNIQUE INDEX tag_name_key ON tag (name_key) WHERE deleted_at IS NULL;

-- Quais tags cada fragmento tem (nenhuma, uma ou várias).
CREATE TABLE fragment_tag (
  fragment_id TEXT    NOT NULL REFERENCES fragment (id) ON DELETE CASCADE,
  tag_id      INTEGER NOT NULL REFERENCES tag (id) ON DELETE CASCADE,
  PRIMARY KEY (fragment_id, tag_id)
) STRICT;

CREATE INDEX fragment_tag_by_tag ON fragment_tag (tag_id);

-- As cinco do começo, que ela aprovou. São tags comuns: dá para renomear, juntar e excluir.
INSERT INTO tag (name, name_key, created_at) VALUES
  ('Inspiração', 'inspiracao', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('Poemas', 'poemas', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('Orientações', 'orientacoes', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('Bastidores', 'bastidores', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('Referências', 'referencias', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
