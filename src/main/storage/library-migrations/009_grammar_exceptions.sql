-- Migração 9 do banco da biblioteca (2026-12-23, ajuste 25):
--
-- O que não é erro para o corretor no Stories Board e no Commonplace: a mesma tabela que
-- cada livro tem (migração 019 dos livros). As ideias e os fragmentos não são de nenhum
-- livro, por isso têm o próprio dicionário.
--
-- kind:
--   'ignore' = "Ignorar" um erro só naquele lugar: o trecho (value), a regra (rule_id) e
--              um pedacinho do texto antes e depois (before, after);
--   'word'   = uma palavra do dicionário (value);
--   'rule'   = uma regra desligada (value = o id da regra; label = a explicação).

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
