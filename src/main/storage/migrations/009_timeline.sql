-- Migração 9: linha do tempo do livro (etapa T1a).
--
-- Um evento é do livro e vale para os dois idiomas. A ordem é pelo ano (um número,
-- pode ser negativo) e, dentro do mesmo ano, pela posição (que ela muda arrastando, T1b).
-- Excluir é lixeira, com Desfazer.

CREATE TABLE timeline_event (
  id         TEXT NOT NULL PRIMARY KEY, -- identificador único (UUID)
  title      TEXT NOT NULL DEFAULT '',  -- pode ficar vazio enquanto ela pensa ("Sem título")
  year       INTEGER NOT NULL,
  when_text  TEXT NOT NULL DEFAULT '',  -- "mais preciso": "fim do outono"
  notes      TEXT NOT NULL DEFAULT '',
  position   INTEGER NOT NULL DEFAULT 0, -- ordem dentro do mesmo ano
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT -- lixeira: preenchido = excluído
) STRICT;
