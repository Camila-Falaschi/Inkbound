-- Migração 5: comentários no texto do manuscrito.
--
-- O comentário fica aqui; o trecho comentado fica marcado DENTRO do texto da cena
-- (item_text.body, no formato do editor), com o id do comentário. Assim a marca
-- acompanha o trecho quando o texto em volta muda, sem guardar posições.
-- Cada idioma tem os seus comentários: os textos em PT e EN são independentes.
-- Resolver não apaga (o destaque some; o comentário fica). Excluir é lixeira, com Desfazer.

CREATE TABLE comment (
  id          TEXT NOT NULL PRIMARY KEY, -- identificador único (UUID)
  -- A cena. ON DELETE CASCADE: se a cena for apagada de verdade, os comentários vão junto.
  item_id     TEXT NOT NULL REFERENCES manuscript_item (id) ON DELETE CASCADE,
  language    TEXT NOT NULL, -- 'pt-BR' ou 'en-US', como em item_text
  kind        TEXT NOT NULL CHECK (kind IN ('general', 'later', 'music', 'quote', 'research')),
  body        TEXT NOT NULL CHECK (trim(body) <> ''),
  quote       TEXT NOT NULL DEFAULT '', -- o trecho comentado, como estava ao comentar
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  resolved_at TEXT, -- preenchido = resolvido
  deleted_at  TEXT  -- lixeira: preenchido = excluído
) STRICT;

-- Índice: deixa rápida a busca "comentários desta cena, neste idioma".
CREATE INDEX comment_by_item ON comment (item_id, language);
