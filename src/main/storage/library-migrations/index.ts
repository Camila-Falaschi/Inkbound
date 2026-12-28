import type { Migration } from '../migrate'
// "?raw" é um recurso do Vite: importa o conteúdo do arquivo como texto (ver migrations/index.ts).
import library from './001_library.sql?raw'
import moods from './002_moods.sql?raw'
import seedMoods from './003_seed_moods.sql?raw'
import seedFragments from './004_seed_fragments.sql?raw'
import seedStory from './005_seed_story.sql?raw'
import seedNumber from './006_seed_number.sql?raw'
import writingDay from './007_writing_day.sql?raw'
import seedInspiration from './008_seed_inspiration.sql?raw'
import grammarExceptions from './009_grammar_exceptions.sql?raw'
import tags from './010_tags.sql?raw'
import guild from './011_guild.sql?raw'
import guildPennant from './012_guild_pennant.sql?raw'

// Migrações do banco da biblioteca (Stories Board, Commonplace e Guild), em ordem.
// São separadas das do livro: cada arquivo tem a própria versão.
// Para mudar o banco: criar 013_....sql e acrescentar uma linha aqui.
// Uma migração já usada NUNCA é editada.
export const LIBRARY_MIGRATIONS: readonly Migration[] = [
  { version: 1, name: '001_library', sql: library },
  { version: 2, name: '002_moods', sql: moods },
  { version: 3, name: '003_seed_moods', sql: seedMoods },
  { version: 4, name: '004_seed_fragments', sql: seedFragments },
  { version: 5, name: '005_seed_story', sql: seedStory },
  { version: 6, name: '006_seed_number', sql: seedNumber },
  { version: 7, name: '007_writing_day', sql: writingDay },
  { version: 8, name: '008_seed_inspiration', sql: seedInspiration },
  { version: 9, name: '009_grammar_exceptions', sql: grammarExceptions },
  { version: 10, name: '010_tags', sql: tags },
  { version: 11, name: '011_guild', sql: guild },
  { version: 12, name: '012_guild_pennant', sql: guildPennant }
]
