-- Migração 22: a imagem de capa e a de contracapa (ajuste 24, item 9 do ROADMAP).
--
-- Ela sobe as duas quando o livro está quase pronto (raro). A imagem já vem com o título:
-- com ela, a capa mostra só a imagem (sem a cor, o título e os enfeites, que ficam
-- guardados no livro para quando ela tirar a imagem). A contracapa só existe com a imagem.
--
-- Uma linha por lado. A imagem fica dentro do livro (entra nas cópias de segurança e no
-- backup), já reduzida: no máximo 2400 px no lado maior (para o PDF), mais uma versão de
-- até 720 px para as telas. Tirar a imagem só preenche removed_at (o "Desfazer" do aviso
-- limpa de novo); subir outra no mesmo lado troca a linha.

CREATE TABLE cover_image (
  side        TEXT NOT NULL PRIMARY KEY CHECK (side IN ('front', 'back')),
  image       BLOB NOT NULL,
  image_type  TEXT NOT NULL CHECK (image_type IN ('image/jpeg', 'image/png')),
  thumb       BLOB NOT NULL, -- a versão das telas, do mesmo tipo
  width       INTEGER NOT NULL, -- da imagem reduzida, em px
  height      INTEGER NOT NULL,
  updated_at  TEXT NOT NULL,
  removed_at  TEXT -- tirada (o Desfazer ainda pode trazer de volta)
) STRICT;
