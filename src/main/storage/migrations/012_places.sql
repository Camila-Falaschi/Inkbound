-- Migração 12: lugares do livro (etapa L1a).
--
-- Um lugar é do livro e vale para os dois idiomas (não tem versão PT e EN), como os
-- personagens, mas mais simples: nome, tipo, informações livres e notas.
-- Excluir é lixeira, com Desfazer.

CREATE TABLE place (
  id         TEXT NOT NULL PRIMARY KEY, -- identificador único (UUID)
  name       TEXT NOT NULL DEFAULT '',  -- pode ficar vazio enquanto ela pensa ("Sem nome")
  kind       TEXT NOT NULL DEFAULT '',  -- o tipo, numa linha: "Cidade portuária", "Floresta"
  notes      TEXT NOT NULL DEFAULT '',  -- texto livre
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT -- lixeira: preenchido = excluído
) STRICT;

-- As informações: campos livres ("Clima: frio", "Governante: a rainha"), na ordem da ficha.
CREATE TABLE place_field (
  place_id TEXT NOT NULL REFERENCES place (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  label    TEXT NOT NULL,
  value    TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (place_id, position)
) STRICT;
