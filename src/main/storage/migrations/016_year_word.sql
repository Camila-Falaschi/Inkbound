-- Migração 16: a palavra que a linha do tempo usa no lugar de "Ano" (etapa D5).
--
-- Fica na mesma linha de ajustes da linha do tempo (migração 10), um por livro.
-- '' = a palavra de sempre, "Ano". Ex.: "Era", "Ciclo".

ALTER TABLE timeline_settings ADD COLUMN year_word TEXT NOT NULL DEFAULT '';
