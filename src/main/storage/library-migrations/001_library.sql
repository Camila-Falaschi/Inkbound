-- Migração 1 do banco da biblioteca (.biblioteca\biblioteca.inkbound).
-- Aqui fica o que não pertence a nenhum livro: o Commonplace e as Story Seeds.
-- Excluir é sempre lixeira (deleted_at), com Desfazer, como nos livros.
-- Humores, a ligação entre seeds e fragmentos e o texto dos contos chegam em
-- migrações próprias, nos passos que usam cada um.

-- Commonplace: um fragmento de inspiração (só texto).
CREATE TABLE fragment (
  id         TEXT NOT NULL PRIMARY KEY, -- identificador único (UUID)
  kind       TEXT NOT NULL CHECK (kind IN ('phrase', 'quote', 'word', 'music')),
  text       TEXT NOT NULL CHECK (trim(text) <> ''),
  source     TEXT NOT NULL DEFAULT '', -- de quem é (citação)
  meaning    TEXT NOT NULL DEFAULT '', -- o que quer dizer (palavra)
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT -- lixeira: preenchido = excluído
) STRICT;

-- Story Seeds: um papel no quadro de quests (a ideia de uma história).
CREATE TABLE seed (
  id          TEXT    NOT NULL PRIMARY KEY, -- identificador único (UUID)
  title       TEXT    NOT NULL DEFAULT '', -- opcional: sem título, as primeiras palavras fazem as vezes
  premise     TEXT    NOT NULL CHECK (trim(premise) <> ''), -- a ideia, em uma ou duas linhas
  -- Tamanho: flash, conto, novela ou "pode virar livro". Vazio (NULL) = ainda não sei.
  size        TEXT    CHECK (size IS NULL OR size IN ('flash', 'short', 'novella', 'book')),
  pull        INTEGER NOT NULL DEFAULT 2 CHECK (pull BETWEEN 1 AND 3), -- o quanto a ideia puxa
  promoted_at TEXT, -- preenchido ao promover a livro: o papel sai do quadro
  created_at  TEXT    NOT NULL,
  updated_at  TEXT    NOT NULL,
  deleted_at  TEXT -- lixeira: preenchido = excluído
) STRICT;
