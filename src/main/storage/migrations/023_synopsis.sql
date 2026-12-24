-- Migração 23: a sinopse do livro (ajuste 26, item 23 do ROADMAP).
--
-- Uma por idioma do livro, escrita em Editar informações. É texto simples: as quebras de
-- linha separam os parágrafos. Sem linha = sem sinopse naquele idioma. Tirar um idioma do
-- livro não apaga a sinopse dele (como o texto do manuscrito): se o idioma voltar, ela volta.

CREATE TABLE book_synopsis (
  language   TEXT NOT NULL PRIMARY KEY,
  text       TEXT NOT NULL CHECK (text <> ''),
  updated_at TEXT NOT NULL
) STRICT;
