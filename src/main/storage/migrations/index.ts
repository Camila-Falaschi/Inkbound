import type { Migration } from '../migrate'
// "?raw" é um recurso do Vite: importa o conteúdo do arquivo como texto.
// Assim o SQL fica num arquivo .sql de verdade (com destaque de sintaxe no editor)
// e mesmo assim vai embutido no app compilado.
import init from './001_init.sql?raw'
import manuscript from './002_manuscript.sql?raw'
import versions from './003_versions.sql?raw'
import brainstorm from './004_brainstorm.sql?raw'
import comments from './005_comments.sql?raw'
import characters from './006_characters.sql?raw'
import relations from './007_character_relations.sql?raw'
import aliases from './008_character_aliases.sql?raw'
import timeline from './009_timeline.sql?raw'
import timelineStart from './010_timeline_start.sql?raw'
import eventLinks from './011_event_links.sql?raw'
import places from './012_places.sql?raw'
import eventPlaces from './013_event_places.sql?raw'
import notes from './014_notes.sql?raw'
import noteLinks from './015_note_links.sql?raw'
import yearWord from './016_year_word.sql?raw'
import characterPortrait from './017_character_portrait.sql?raw'
import illustrations from './018_illustrations.sql?raw'
import grammarExceptions from './019_grammar_exceptions.sql?raw'
import shelf from './020_shelf.sql?raw'
import coverDesign from './021_cover_design.sql?raw'
import coverImage from './022_cover_image.sql?raw'
import synopsis from './023_synopsis.sql?raw'
import featured from './024_featured.sql?raw'

// Todas as migrações do arquivo de livro, em ordem.
// Para mudar o banco: criar 025_....sql e acrescentar uma linha aqui.
// Uma migração já usada NUNCA é editada.
export const MIGRATIONS: readonly Migration[] = [
  { version: 1, name: '001_init', sql: init },
  { version: 2, name: '002_manuscript', sql: manuscript },
  { version: 3, name: '003_versions', sql: versions },
  { version: 4, name: '004_brainstorm', sql: brainstorm },
  { version: 5, name: '005_comments', sql: comments },
  { version: 6, name: '006_characters', sql: characters },
  { version: 7, name: '007_character_relations', sql: relations },
  { version: 8, name: '008_character_aliases', sql: aliases },
  { version: 9, name: '009_timeline', sql: timeline },
  { version: 10, name: '010_timeline_start', sql: timelineStart },
  { version: 11, name: '011_event_links', sql: eventLinks },
  { version: 12, name: '012_places', sql: places },
  { version: 13, name: '013_event_places', sql: eventPlaces },
  { version: 14, name: '014_notes', sql: notes },
  { version: 15, name: '015_note_links', sql: noteLinks },
  { version: 16, name: '016_year_word', sql: yearWord },
  { version: 17, name: '017_character_portrait', sql: characterPortrait },
  { version: 18, name: '018_illustrations', sql: illustrations },
  { version: 19, name: '019_grammar_exceptions', sql: grammarExceptions },
  { version: 20, name: '020_shelf', sql: shelf },
  { version: 21, name: '021_cover_design', sql: coverDesign },
  { version: 22, name: '022_cover_image', sql: coverImage },
  { version: 23, name: '023_synopsis', sql: synopsis },
  { version: 24, name: '024_featured', sql: featured }
]
