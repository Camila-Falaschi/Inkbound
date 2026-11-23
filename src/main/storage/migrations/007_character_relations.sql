-- Migração 7: relações entre personagens (etapa P2a).
--
-- Uma relação liga dois personagens e aparece nas duas fichas, cada uma com o seu
-- nome. Criada na ficha da Luna com o Kael: label = o que o Kael é da Luna ("irmão");
-- back_label = o que a Luna é do Kael ("irmã"; pode ficar vazio).
-- Se um dos dois estiver na lixeira, a relação some das fichas (e volta com ele).

CREATE TABLE character_relation (
  id         TEXT NOT NULL PRIMARY KEY, -- identificador único (UUID)
  from_id    TEXT NOT NULL REFERENCES character (id) ON DELETE CASCADE, -- a ficha onde foi criada
  to_id      TEXT NOT NULL REFERENCES character (id) ON DELETE CASCADE,
  label      TEXT NOT NULL DEFAULT '', -- o que to_id é de from_id
  back_label TEXT NOT NULL DEFAULT '', -- o que from_id é de to_id
  created_at TEXT NOT NULL,
  CHECK (from_id <> to_id)
) STRICT;

-- Índices: deixam rápida a busca "relações deste personagem", dos dois lados.
CREATE INDEX relation_by_from ON character_relation (from_id);
CREATE INDEX relation_by_to ON character_relation (to_id);
