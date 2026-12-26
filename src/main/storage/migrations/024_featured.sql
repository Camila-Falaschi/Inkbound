-- Migração 24: os livros em destaque (ajuste 38).
--
-- featured = 1: o livro fica na estante Em destaque, a primeira de Meus livros. Só vale para um
-- livro em andamento (shelf = 'writing'); ao ir para outra estante, volta a 0.
--
-- É uma coluna à parte, e não mais um valor de "shelf", porque o SQLite não deixa mudar o CHECK
-- daquela coluna sem refazer a tabela. Quem junta as duas é o book-repo (shelf = 'featured').

ALTER TABLE book ADD COLUMN featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1));
