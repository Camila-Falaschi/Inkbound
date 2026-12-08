-- Migração 6 do banco da biblioteca: o número de cada quest ("Nº 07", design de dezembro).
-- As quests que já existem (também as da lixeira e as que viraram livro) são numeradas
-- pela data em que foram pregadas, a partir de 1. Uma quest nova recebe o maior número
-- já usado mais 1 (ver insertSeed): um número nunca é reaproveitado.
ALTER TABLE seed ADD COLUMN number INTEGER;

UPDATE seed SET number = (
  SELECT count(*) FROM seed AS earlier
  WHERE earlier.created_at < seed.created_at
     OR (earlier.created_at = seed.created_at AND earlier.rowid <= seed.rowid)
);

-- Duas quests nunca têm o mesmo número.
CREATE UNIQUE INDEX seed_number ON seed (number);
