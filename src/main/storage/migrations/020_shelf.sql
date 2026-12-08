-- Migração 20: a estante do livro em Meus livros (etapa V4 do visual novo).
--
-- shelf:
--   'writing'   = Em andamento (todo livro começa aqui, inclusive os que já existiam);
--   'completed' = Concluídos (a capa ganha o selo "FIM");
--   'archived'  = Arquivados (a capa fica em couro com prata). Arquivar nunca apaga nada.
-- Mudar de estante não conta como edição: updated_at não muda.

ALTER TABLE book ADD COLUMN shelf TEXT NOT NULL DEFAULT 'writing'
  CHECK (shelf IN ('writing', 'completed', 'archived'));
