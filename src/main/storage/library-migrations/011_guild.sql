-- Migração 11 do banco da biblioteca (2026-12-28, ajuste 43):
--
-- A Guild: os nomes que ela coleciona para os personagens. Só acrescenta tabelas.
-- "Já usado" não fica guardado: é calculado pelos personagens dos livros.

-- number: o número do registro, que aparece na carteirinha. AUTOINCREMENT nunca reaproveita um número.
-- name: o nome principal ("Zain"). variations: as outras formas, uma lista em JSON (["Zayn"]).
CREATE TABLE guild_name (
  number     INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  id         TEXT    NOT NULL UNIQUE,
  name       TEXT    NOT NULL CHECK (trim(name) <> ''),
  variations TEXT    NOT NULL DEFAULT '[]' CHECK (json_valid(variations)),
  note       TEXT    NOT NULL DEFAULT '',
  created_at TEXT    NOT NULL,
  updated_at TEXT    NOT NULL,
  deleted_at TEXT
) STRICT;

-- As origens de um nome, na ordem em que ela pôs: o significado pode mudar de um país para
-- outro. origin vazia = um significado (ou link) ainda sem origem.
CREATE TABLE guild_origin (
  name_id  TEXT    NOT NULL REFERENCES guild_name (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  origin   TEXT    NOT NULL DEFAULT '',
  meaning  TEXT    NOT NULL DEFAULT '',
  link     TEXT    NOT NULL DEFAULT '',
  PRIMARY KEY (name_id, position)
) STRICT;

-- A bandeira (ou o símbolo) que ela escolheu para uma origem. Sem linha = a que o app sugere.
-- origin_key: a origem em minúsculas e sem acentos.
CREATE TABLE guild_flag (
  origin_key TEXT NOT NULL PRIMARY KEY CHECK (origin_key <> ''),
  flag       TEXT NOT NULL CHECK (flag <> '')
) STRICT;
