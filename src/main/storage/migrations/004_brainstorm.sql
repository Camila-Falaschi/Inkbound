-- Migração 4: o Brainstorm do livro.
--
-- Cada livro tem duas áreas: o Brainstorm (as ideias e cenas originais, de antes de
-- escrever o livro de verdade; a história pode mudar por completo) e o Manuscrito.
-- O Brainstorm é UMA página só, contínua: sem partes, capítulos ou cenas, e sem
-- separar idioma (é rascunho de ideias, escrito na língua que vier). Continua editável.
--
-- Uma linha só por livro (id sempre 1), criada aqui mesmo, vazia: assim todo livro,
-- inclusive os que já existiam antes desta migração, ganha o seu Brainstorm.

CREATE TABLE brainstorm (
  id         INTEGER NOT NULL PRIMARY KEY CHECK (id = 1), -- uma linha só
  body       TEXT,    -- o texto no formato do editor (JSON), como em item_text; NULL = vazio
  word_count INTEGER NOT NULL DEFAULT 0 CHECK (word_count >= 0),
  updated_at TEXT    NOT NULL
) STRICT;

-- strftime(... '%f' ...) dá os milissegundos: a data fica no mesmo formato das outras (ISO 8601, UTC).
INSERT INTO brainstorm (id, body, word_count, updated_at)
VALUES (1, NULL, 0, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
