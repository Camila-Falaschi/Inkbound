-- Migração 21: os enfeites da capa (ajuste 22, item 9 do ROADMAP).
--
-- Cada livro escolhe, em Editar informações, o desenho do meio (cover_art), a moldura
-- (cover_frame), o enfeite de cima (cover_top) e o de baixo (cover_bottom). Os nomes são os
-- de shared/book.ts (COVER_ARTS etc.); 'none' = sem aquele enfeite.
--
-- Os livros que já existem ganham a combinação preferida dela: constelação, moldura simples,
-- ramo de louro em cima e estrela embaixo (a cor da capa de cada um não muda).
--
-- Sem CHECK de propósito: o SQLite não deixa mudar um CHECK sem refazer a tabela, e assim um
-- desenho novo entra só com código. Quem garante que só nome conhecido é gravado é o
-- library-service (validateBookInfo); na leitura, um nome desconhecido vira o padrão.

ALTER TABLE book ADD COLUMN cover_art TEXT NOT NULL DEFAULT 'constellation';
ALTER TABLE book ADD COLUMN cover_frame TEXT NOT NULL DEFAULT 'single';
ALTER TABLE book ADD COLUMN cover_top TEXT NOT NULL DEFAULT 'laurel';
ALTER TABLE book ADD COLUMN cover_bottom TEXT NOT NULL DEFAULT 'star';
