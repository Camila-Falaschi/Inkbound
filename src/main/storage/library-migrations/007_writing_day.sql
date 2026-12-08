-- Migração 7 do banco da biblioteca: os dias em que ela escreveu (a constelação da
-- semana no Início, design de dezembro). Um dia por linha, no relógio do computador
-- ("2026-12-08"); conta salvar o texto de um livro ou de um conto do quadro.
-- Começa vazia: os dias de antes desta versão não foram guardados.
CREATE TABLE writing_day (
  day TEXT PRIMARY KEY CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
) STRICT;
