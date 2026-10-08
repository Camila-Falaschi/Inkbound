-- Migração 2 do banco da biblioteca: humores, as etiquetas opcionais dos fragmentos.
-- A mesma lista de humores vai servir para as seeds (seed_mood, no passo S1).
--
-- O nome é guardado sempre arrumado e em minúsculas ("mar", nunca "Mar"): quem
-- arruma é o app, antes de gravar. Por isso o UNIQUE simples já impede dois
-- humores iguais. (O "COLLATE NOCASE" do SQLite não serviria: ele só ignora
-- maiúsculas em letras sem acento.)
--
-- Um humor nunca é apagado. Sem nenhum fragmento, ele só deixa de aparecer nas
-- listas; e o Desfazer de um fragmento excluído traz os humores dele de volta.

CREATE TABLE mood (
  id         INTEGER NOT NULL PRIMARY KEY, -- número criado pelo SQLite
  name       TEXT    NOT NULL UNIQUE CHECK (trim(name) <> '' AND length(name) <= 40),
  created_at TEXT    NOT NULL
) STRICT;

-- Quais humores cada fragmento tem, na ordem em que foram escritos.
-- ON DELETE CASCADE: se um fragmento for apagado de verdade, as ligações vão junto.
CREATE TABLE fragment_mood (
  fragment_id TEXT    NOT NULL REFERENCES fragment (id) ON DELETE CASCADE,
  mood_id     INTEGER NOT NULL REFERENCES mood (id),
  position    INTEGER NOT NULL CHECK (position >= 0),
  PRIMARY KEY (fragment_id, mood_id)
) STRICT;

-- Índice: deixa rápido contar quantos fragmentos usam cada humor.
CREATE INDEX fragment_mood_by_mood ON fragment_mood (mood_id);
