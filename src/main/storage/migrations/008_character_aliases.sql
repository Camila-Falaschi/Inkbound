-- Migração 8: apelidos dos personagens (etapa P2b).
--
-- "Também chamado de": outros nomes do personagem ("Lu", "a cartógrafa"), na ordem
-- da ficha. Servem para achar o personagem no texto (aparições), junto com o nome.

CREATE TABLE character_alias (
  character_id TEXT NOT NULL REFERENCES character (id) ON DELETE CASCADE,
  position     INTEGER NOT NULL,
  alias        TEXT NOT NULL CHECK (trim(alias) <> ''),
  PRIMARY KEY (character_id, position)
) STRICT;
