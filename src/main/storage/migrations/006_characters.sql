-- Migração 6: personagens do livro (etapa P1).
--
-- Um personagem é do livro e vale para os dois idiomas (não tem versão PT e EN).
-- A cor do círculo com a inicial sai do id (não é guardada).
-- Excluir é lixeira, com Desfazer.

CREATE TABLE character (
  id         TEXT NOT NULL PRIMARY KEY, -- identificador único (UUID)
  name       TEXT NOT NULL DEFAULT '',  -- pode ficar vazio enquanto ela pensa ("Sem nome")
  role       TEXT NOT NULL DEFAULT '',  -- o papel: "Protagonista", "Irmão da Luna"
  summary    TEXT NOT NULL DEFAULT '',  -- uma linha: "Também chamada de Lu pelo irmão."
  main       INTEGER NOT NULL DEFAULT 0 CHECK (main IN (0, 1)), -- 1 = principal; 0 = secundário
  notes      TEXT NOT NULL DEFAULT '',  -- texto livre
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT -- lixeira: preenchido = excluído
) STRICT;

-- As informações básicas: campos livres ("Idade: 24", "Magia: fogo"), na ordem da ficha.
CREATE TABLE character_field (
  character_id TEXT NOT NULL REFERENCES character (id) ON DELETE CASCADE,
  position     INTEGER NOT NULL,
  label        TEXT NOT NULL,
  value        TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (character_id, position)
) STRICT;
