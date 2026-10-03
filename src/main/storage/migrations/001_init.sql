-- Migração 1: informações do livro (tela Novo livro).
-- Cada arquivo .inkbound é um livro, então esta tabela tem uma única linha (id = 1).
--
-- STRICT faz o SQLite recusar valores do tipo errado (ex.: número numa coluna TEXT).
-- Por padrão ele aceitaria e converteria em silêncio.
--
-- As regras CHECK são a última linha de defesa. As mensagens amigáveis
-- ("o livro precisa de um título") ficam no código, antes de chegar aqui.

CREATE TABLE book (
  id          INTEGER NOT NULL PRIMARY KEY CHECK (id = 1),
  title       TEXT    NOT NULL CHECK (trim(title) <> ''),
  author      TEXT    NOT NULL DEFAULT '',
  genre       TEXT    NOT NULL DEFAULT '',
  -- Idiomas em JSON, ex.: ["pt-BR","en-US"]. Pelo menos um.
  languages   TEXT    NOT NULL CHECK (json_valid(languages) AND json_array_length(languages) > 0),
  cover_color TEXT    NOT NULL,
  created_at  TEXT    NOT NULL, -- data e hora em ISO 8601 (UTC)
  updated_at  TEXT    NOT NULL
) STRICT;
