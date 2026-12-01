-- Migração 14: notas do livro (etapa N1).
--
-- Uma nota é um texto curto, do livro, que vale para os dois idiomas ("Ideias que ainda
-- não estão no manuscrito"). As ligações com capítulos, personagens, eventos e lugares
-- entram no N2. Excluir é lixeira, com Desfazer.

CREATE TABLE note (
  id         TEXT NOT NULL PRIMARY KEY, -- identificador único (UUID)
  body       TEXT NOT NULL DEFAULT '',  -- o texto da nota (vazio só enquanto ela começa a escrever)
  created_at TEXT NOT NULL,             -- a ordem da tela: as mais novas primeiro
  updated_at TEXT NOT NULL,
  deleted_at TEXT -- lixeira: preenchido = excluído
) STRICT;
