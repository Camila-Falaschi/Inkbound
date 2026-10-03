-- Migração 2: a estrutura do manuscrito e os textos de cada idioma.
--
-- manuscript_item é a árvore da sidebar (ESTRUTURA): partes, capítulos e cenas.
-- Uma tabela só para os três níveis, porque mover, reordenar e excluir é a
-- mesma operação em qualquer nível. Quem pode ficar dentro de quem
-- (cena só dentro de capítulo etc.) é conferido no código (manuscript-service.ts).
--
-- item_text guarda o título e o texto de cada item, UMA LINHA POR IDIOMA:
-- português e inglês são versões independentes, nunca traduções automáticas.
-- A estrutura (a árvore) é a mesma para os dois idiomas.

CREATE TABLE manuscript_item (
  id         TEXT    NOT NULL PRIMARY KEY, -- identificador único (UUID)
  -- Item "pai". Vazio (NULL) = está na raiz do livro.
  -- ON DELETE CASCADE: se um item for apagado de verdade, os filhos vão junto.
  parent_id  TEXT    REFERENCES manuscript_item (id) ON DELETE CASCADE,
  kind       TEXT    NOT NULL CHECK (kind IN ('part', 'chapter', 'scene')),
  -- Ordem entre os irmãos. Pode ter buracos (0, 1, 4...): só a ordem importa.
  position   INTEGER NOT NULL CHECK (position >= 0),
  created_at TEXT    NOT NULL,
  updated_at TEXT    NOT NULL,
  -- Lixeira: preenchido = excluído (com Desfazer). O item continua no banco.
  deleted_at TEXT
) STRICT;

-- Índice: deixa rápida a busca "filhos deste item, em ordem".
CREATE INDEX manuscript_item_by_parent ON manuscript_item (parent_id, position);

CREATE TABLE item_text (
  item_id    TEXT    NOT NULL REFERENCES manuscript_item (id) ON DELETE CASCADE,
  language   TEXT    NOT NULL, -- 'pt-BR' ou 'en-US'
  title      TEXT    NOT NULL DEFAULT '',
  body       TEXT,             -- o texto do editor (só cenas); entra com o editor
  word_count INTEGER NOT NULL DEFAULT 0 CHECK (word_count >= 0),
  updated_at TEXT    NOT NULL,
  PRIMARY KEY (item_id, language)
) STRICT;
