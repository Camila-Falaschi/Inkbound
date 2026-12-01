-- Migração 10: o marco "A história começa" na linha do tempo (etapa T1b).
--
-- Um marco por livro, num ano escolhido por ela: os eventos desse ano em diante
-- acontecem durante o livro; os de antes são o que veio antes. Uma linha só (id = 1),
-- criada aqui, como a do Brainstorm. null = o livro ainda não tem o marco.

CREATE TABLE timeline_settings (
  id               INTEGER NOT NULL PRIMARY KEY CHECK (id = 1),
  story_start_year INTEGER
) STRICT;

INSERT INTO timeline_settings (id, story_start_year) VALUES (1, NULL);
