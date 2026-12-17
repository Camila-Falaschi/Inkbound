-- Migração 8 do banco da biblioteca (2026-12-17, ajuste 15):
--
-- A inspiração da quest: o que deu a ideia (muitas vezes a música que ela estava ouvindo).
-- Opcional: vazio = não anotada. As quests que já existem ficam sem.
ALTER TABLE seed ADD COLUMN inspiration TEXT NOT NULL DEFAULT '';

-- O pull ("o quanto a ideia puxa", de 1 a 3) saiu do app no ajuste 4 e ficou guardado;
-- a pedido dela, agora sai também do arquivo, das quests antigas inclusive. (Antes de
-- migrar, o app guarda uma cópia do arquivo em .seguranca, como sempre.)
ALTER TABLE seed DROP COLUMN pull;
