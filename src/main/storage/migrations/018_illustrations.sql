-- Migração 18: ilustrações do livro (etapa D8a; design: Illustrations.dc.html).
--
-- A imagem fica dentro do livro (entra nas cópias de segurança e no backup), já
-- reduzida: no máximo 2400 px no lado maior, mais uma miniatura (até 480 px) para a
-- grade da tela. Cada ilustração fica "depois de" um capítulo ou cena (after_id) ou no
-- começo do livro (after_id NULL); no mesmo lugar, vale a posição. Excluir é lixeira.

CREATE TABLE illustration (
  id          TEXT NOT NULL PRIMARY KEY, -- identificador único (UUID)
  name        TEXT NOT NULL DEFAULT '',  -- "Mapa de Arken" (começa com o nome do arquivo)
  image       BLOB NOT NULL,             -- a imagem reduzida
  image_type  TEXT NOT NULL CHECK (image_type IN ('image/jpeg', 'image/png')),
  thumb       BLOB NOT NULL,             -- a miniatura, do mesmo tipo
  width       INTEGER NOT NULL,          -- da imagem reduzida, em px
  height      INTEGER NOT NULL,
  display     TEXT NOT NULL DEFAULT 'centered' CHECK (display IN ('full', 'centered', 'caption')),
  -- Onde fica: depois deste capítulo ou cena. NULL = no começo do livro. Se o item for
  -- apagado de verdade, ela vai para o começo (não some).
  after_id    TEXT REFERENCES manuscript_item (id) ON DELETE SET NULL,
  position    INTEGER NOT NULL,          -- a ordem entre as que ficam no mesmo lugar
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  deleted_at  TEXT -- lixeira: preenchido = excluída
) STRICT;

-- A legenda de cada idioma (como o texto do livro, uma para cada).
CREATE TABLE illustration_caption (
  illustration_id TEXT NOT NULL REFERENCES illustration (id) ON DELETE CASCADE,
  language        TEXT NOT NULL,
  caption         TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (illustration_id, language)
) STRICT;
