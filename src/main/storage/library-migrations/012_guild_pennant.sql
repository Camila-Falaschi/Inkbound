-- Migração 12 do banco da biblioteca (2026-12-28, ajuste 43):
--
-- A cor da flâmula no alto de cada folha da Guild. Só acrescenta uma tabela.
-- origin_key: a origem em minúsculas e sem acentos; vazia = a folha "Sem origem";
-- "*" = a cor de todas as folhas que não têm uma própria. Sem linha = a do app (marfim).
CREATE TABLE guild_pennant (
  origin_key TEXT NOT NULL PRIMARY KEY,
  color      TEXT NOT NULL CHECK (color <> '')
) STRICT;
