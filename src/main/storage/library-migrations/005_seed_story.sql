-- Migração 5 do banco da biblioteca: o conto de cada seed ("Pegue essa quest").
-- Um conto por seed, num idioma só (Português de começo; troca-se no rodapé do editor).
-- O papel continua no quadro enquanto o conto é escrito. Seed na lixeira leva o conto
-- junto (ele volta com o Desfazer); se a seed for apagada de verdade, o conto vai junto.
CREATE TABLE seed_story (
  seed_id     TEXT    NOT NULL PRIMARY KEY REFERENCES seed (id) ON DELETE CASCADE,
  language    TEXT    NOT NULL DEFAULT 'pt-BR' CHECK (language IN ('pt-BR', 'en-US')),
  title       TEXT    NOT NULL DEFAULT '', -- opcional
  body        TEXT, -- o texto no formato do editor (JSON); NULL = ainda vazio
  word_count  INTEGER NOT NULL DEFAULT 0 CHECK (word_count >= 0),
  book_folder TEXT, -- preenchido ao promover a livro (próximo passo)
  created_at  TEXT    NOT NULL, -- quando a quest foi aceita
  updated_at  TEXT    NOT NULL
) STRICT;
