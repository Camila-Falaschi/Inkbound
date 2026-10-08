-- Migração 3: histórico de versões dos textos.
--
-- Cada linha é uma "fotografia" do texto de uma cena num idioma, guardada:
--   - sozinha, a cada hora de escrita (reason = 'auto'), com o texto como estava
--     ANTES do salvamento que passou da hora: o começo da sessão fica guardado;
--   - quando a pessoa dá um nome à versão atual (reason = 'named');
--   - antes de restaurar uma versão antiga (reason = 'before-restore'), para a
--     restauração nunca perder o texto que estava lá.
-- O texto atual continua em item_text; aqui ficam só as fotografias.

CREATE TABLE text_version (
  id         INTEGER NOT NULL PRIMARY KEY,
  -- ON DELETE CASCADE: se a cena for apagada de verdade, o histórico vai junto.
  -- (Mandar para a lixeira não apaga: deleted_at não mexe aqui.)
  item_id    TEXT    NOT NULL REFERENCES manuscript_item (id) ON DELETE CASCADE,
  language   TEXT    NOT NULL, -- 'pt-BR' ou 'en-US'
  body       TEXT    NOT NULL, -- o texto no formato do editor (JSON), como em item_text
  word_count INTEGER NOT NULL CHECK (word_count >= 0),
  name       TEXT    NOT NULL DEFAULT '', -- '' = sem nome (automática ou antes de restaurar)
  reason     TEXT    NOT NULL CHECK (reason IN ('auto', 'named', 'before-restore')),
  created_at TEXT    NOT NULL -- quando o texto estava assim (ISO 8601, UTC)
) STRICT;

-- Índice: deixa rápida a busca "versões deste texto, da mais recente para a mais antiga".
CREATE INDEX text_version_by_text ON text_version (item_id, language, created_at);
