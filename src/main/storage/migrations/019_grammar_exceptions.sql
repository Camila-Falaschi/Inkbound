-- Migração 19: o que não é erro para o corretor, neste livro (etapa G3).
--
-- kind:
--   'ignore' = "Ignorar" um erro só naquele lugar: o trecho (value), a regra (rule_id) e
--              um pedacinho do texto antes e depois (before, after);
--   'word'   = uma palavra do dicionário do livro (value);
--   'rule'   = uma regra desligada no livro (value = o id da regra; label = a explicação).
-- Cada um vale num idioma. Tirar da lista apaga a linha (é fácil pôr de novo).

CREATE TABLE grammar_exception (
  id         TEXT NOT NULL PRIMARY KEY, -- identificador único (UUID)
  kind       TEXT NOT NULL CHECK (kind IN ('ignore', 'word', 'rule')),
  language   TEXT NOT NULL,
  value      TEXT NOT NULL CHECK (value <> ''),
  rule_id    TEXT NOT NULL DEFAULT '',
  before     TEXT NOT NULL DEFAULT '',
  after      TEXT NOT NULL DEFAULT '',
  label      TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
) STRICT;

-- O mesmo não entra duas vezes.
CREATE UNIQUE INDEX grammar_exception_same ON grammar_exception (kind, language, value, rule_id, before, after);
