-- Migração 17: imagem no retrato do personagem (etapa D7).
--
-- A imagem fica dentro do livro (assim entra sozinha nas cópias de segurança e no
-- backup), já reduzida para no máximo 512 px. NULL = sem imagem (o círculo com a inicial).

ALTER TABLE character ADD COLUMN portrait BLOB;
ALTER TABLE character ADD COLUMN portrait_type TEXT NOT NULL DEFAULT ''; -- 'image/jpeg' ou 'image/png'
