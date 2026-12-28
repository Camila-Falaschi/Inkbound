// Contrato entre as telas (renderer) e o processo principal (main).
// Tudo o que as telas podem pedir ao main aparece aqui, com tipos.
// O preload implementa esta interface; o renderer a enxerga em window.inkbound.

import type { BackupStatus, ChooseBackupDirResult, RunBackupResult, SaveReadableCopyResult } from './backup'
import type {
  BookCommentsResult,
  CommentEditInput,
  CommentListResult,
  NewCommentInput,
  RestoreCommentResult,
  SaveCommentResult,
  TrashCommentResult
} from './comments'
import type {
  ReorderTimelineResult,
  RestoreTimelineEventResult,
  SaveTimelineEventResult,
  StoryStartResult,
  YearWordResult,
  TimelineEventInput,
  TimelineListResult,
  TrashTimelineEventResult
} from './timeline'
import type {
  AppearancesResult,
  CharacterInput,
  CharacterListResult,
  PortraitResult,
  RelationChangeResult,
  RelationInput,
  RestoreCharacterResult,
  SaveCharacterResult,
  TrashCharacterResult
} from './characters'
import type { AddGuildNamesResult, ChangeGuildResult, GuildNameInput, GuildResult, TrashGuildNameResult } from './guild'
import type {
  IllustrationImageResult,
  IllustrationInput,
  IllustrationListResult,
  ReorderIllustrationsResult,
  RestoreIllustrationResult,
  SaveIllustrationResult,
  TrashIllustrationResult
} from './illustrations'
import type {
  AddGrammarExceptionResult,
  GrammarCheckResult,
  GrammarExceptionInput,
  GrammarScope,
  GrammarStatus,
  GrammarWordsResult,
  RemoveGrammarExceptionResult
} from './grammar'
import type { HomeResult, PastWeekResult } from './home'
import type { TextSearchResult } from './quick-jump'
import type { BookReferencesResult } from './references'
import type { RecordKind, RestoreRecordResult, TrashedRecordsResult } from './trash'
import type { NoteInput, NoteListResult, RestoreNoteResult, SaveNoteResult, TrashNoteResult } from './notes'
import type { PlaceInput, PlaceListResult, RestorePlaceResult, SavePlaceResult, TrashPlaceResult } from './places'
import type {
  AddFragmentResult,
  AddTagResult,
  ChangeTagResult,
  AddSeedResult,
  EditFragmentResult,
  EditSeedResult,
  FragmentInput,
  FragmentListResult,
  FragmentOfTheDayResult,
  LibraryDataResult,
  PromoteSeedResult,
  RestoreFragmentResult,
  RestoreLibraryDataResult,
  RestoreSeedResult,
  SeedInput,
  SeedListResult,
  TrashFragmentResult,
  TrashTagResult,
  TrashSeedResult
} from './library-data'
import type {
  BookInfo,
  CoverSide,
  Language,
  BookOverviewResult,
  CreateBookResult,
  ListBooksResult,
  MoveBookToShelfResult,
  RemoveCoverImageResult,
  RestoreBookResult,
  RestoreCoverImageResult,
  RestoreSafetyCopyResult,
  SafetyCopyInfoResult,
  SetCoverImageResult,
  Shelf,
  TrashBookResult,
  UpdateBookResult
} from './book'
import type {
  AddItemResult,
  BrainstormResult,
  SaveBrainstormResult,
  SaveSceneTextResult,
  SceneHistoryResult,
  SceneTextResult,
  SceneVersionResult,
  StructureChangeResult,
  StructureResult,
  TrashItemResult,
  TrashListResult,
  TrashSummaryResult
} from './manuscript'
import type { RichTextDoc } from './rich-text'

export type Theme = 'light' | 'dark'

/** A cor de destaque do app (D6, com as quatro do design de dezembro; a primeira é a padrão). */
export type Accent = 'navy' | 'clay' | 'teal' | 'violet'

export const ACCENTS: readonly Accent[] = ['navy', 'clay', 'teal', 'violet']

/** O jeito do app: tema e cor de destaque (valem para tudo, ficam nas configurações). */
export interface Appearance {
  theme: Theme
  accent: Accent
}

export interface InkboundApi {
  /**
   * Avisa quando a pessoa pede para fechar a janela (o fechamento fica esperando
   * a resposta em answerClose). Devolve a função que para de escutar.
   */
  onCloseRequested(callback: () => void): () => void
  /** Resposta ao pedido de fechar: "close" fecha a janela; "stay" a mantém aberta. */
  answerClose(answer: 'close' | 'stay'): void

  /** Alterna entre tema claro e escuro, salva a escolha e devolve o tema novo. */
  toggleTheme(): Promise<Theme>
  /** O tema e a cor de destaque guardados nas configurações. */
  getAppearance(): Promise<Appearance>
  /** Escolhe o tema (Claro / Escuro). */
  setTheme(theme: Theme): Promise<Theme>
  /** Escolhe a cor de destaque. */
  setAccent(accent: Accent): Promise<Accent>
  /** O nome do autor, um só para todos os livros ('' quando não informado). */
  getAuthorName(): Promise<string>
  /** Salva o nome do autor e devolve como ficou (sem espaços nas pontas). */
  setAuthorName(name: string): Promise<string>
  /** Pasta onde ficam os livros (em desenvolvimento, a pasta de teste). */
  getLibraryLocation(): Promise<string>
  /** Lista os livros da biblioteca (mais recentes primeiro). */
  listBooks(): Promise<ListBooksResult>
  /** Abre o banco da biblioteca (Stories Board e Commonplace), criando na primeira vez. */
  getLibraryData(): Promise<LibraryDataResult>
  /** Troca o banco da biblioteca danificado pela cópia de segurança íntegra mais recente. */
  restoreLibraryData(): Promise<RestoreLibraryDataResult>
  /** Fragmentos do Commonplace (fora da lixeira), os mais novos primeiro. */
  listFragments(): Promise<FragmentListResult>
  /** Guarda um fragmento novo no Commonplace. Os dados são conferidos no processo principal. */
  addFragment(input: FragmentInput): Promise<AddFragmentResult>
  /** Salva as mudanças de um fragmento (texto, título, tipo, fonte, significado, tags). */
  editFragment(id: string, input: FragmentInput): Promise<EditFragmentResult>
  /** Põe um fragmento na lixeira. Devolve a data da exclusão, para o Desfazer. */
  trashFragment(id: string): Promise<TrashFragmentResult>
  /** Desfaz a exclusão de um fragmento (a data é a que trashFragment devolveu). */
  restoreFragment(id: string, deletedAt: string): Promise<RestoreFragmentResult>
  /** Cria uma tag do Commonplace (ou devolve a que já existe com esse nome). */
  addTag(name: string): Promise<AddTagResult>
  renameTag(id: number, name: string): Promise<ChangeTagResult>
  /** Junta uma tag com outra: os fragmentos dela passam para a outra, e ela sai da lista. */
  mergeTag(id: number, intoId: number): Promise<ChangeTagResult>
  /** Exclui uma tag (nunca os fragmentos dela). Devolve a data da exclusão, para o Desfazer. */
  trashTag(id: number): Promise<TrashTagResult>
  restoreTag(id: number, deletedAt: string): Promise<ChangeTagResult>
  /** A Guild (ajuste 43): os nomes, com os personagens que já os usam, e as bandeiras. */
  getGuild(): Promise<GuildResult>
  /** Guarda um ou vários nomes. Um que já existe recebe as origens novas, sem se repetir. */
  addGuildNames(names: GuildNameInput[]): Promise<AddGuildNamesResult>
  editGuildName(id: string, input: GuildNameInput): Promise<ChangeGuildResult>
  trashGuildName(id: string): Promise<TrashGuildNameResult>
  restoreGuildName(id: string, deletedAt: string): Promise<ChangeGuildResult>
  /** A bandeira ou o símbolo de uma origem (null = a que o app sugere). */
  setGuildFlag(origin: string, flag: string | null): Promise<ChangeGuildResult>
  /** A cor da flâmula de uma folha. origin null = todas, e as escolhas de cada folha saem. */
  setGuildPennant(origin: string | null, color: string): Promise<ChangeGuildResult>
  /** O fragmento do dia, para a estante: o mesmo o dia inteiro (sorteado na 1ª vez do dia). */
  getFragmentOfTheDay(): Promise<FragmentOfTheDayResult>
  /** "Outro →": sorteia outro fragmento, que passa a ser o do dia. */
  drawAnotherFragmentOfTheDay(): Promise<FragmentOfTheDayResult>
  /** O Início: a semana em estrelas, onde ela parou, a quest do dia e o lembrete de backup. */
  getHome(): Promise<HomeResult>
  /** A constelação de uma semana passada: 1 = os 7 dias antes dos últimos 7, e assim por diante. */
  getPastWeek(weeksAgo: number): Promise<PastWeekResult>
  /** "Agora não" no lembrete de backup do Início: esconde até o dia seguinte. */
  dismissBackupReminder(): Promise<void>
  /** As seeds do quadro: as que mais puxam primeiro. */
  listSeeds(): Promise<SeedListResult>
  /** Prega uma seed nova no quadro. Os dados são conferidos no processo principal. */
  addSeed(input: SeedInput): Promise<AddSeedResult>
  /** Salva as mudanças de uma seed do quadro. */
  editSeed(id: string, input: SeedInput): Promise<EditSeedResult>
  /** Tira uma seed do quadro (lixeira). Devolve a data da exclusão, para o Desfazer. */
  trashSeed(id: string): Promise<TrashSeedResult>
  /** Desfaz a exclusão de uma seed (a data é a que trashSeed devolveu). */
  restoreSeed(id: string, deletedAt: string): Promise<RestoreSeedResult>
  /**
   * "Pegue essa quest": cria o livro com tudo da quest no Brainstorm (e o conto, se uma quest
   * antiga tinha um) e tira a quest do quadro.
   */
  promoteSeed(seedId: string): Promise<PromoteSeedResult>
  /** Abre a Visão geral de um livro, pelo nome da pasta dele na biblioteca. */
  getBookOverview(folderName: string): Promise<BookOverviewResult>
  /** Cria um livro novo na biblioteca. Os dados são validados no processo principal. */
  createBook(info: BookInfo): Promise<CreateBookResult>
  /** Salva as informações de um livro (título, autor, gênero, idiomas, capa). */
  updateBook(folderName: string, info: BookInfo): Promise<UpdateBookResult>
  /** Põe (ou troca) a imagem da capa ou da contracapa; a imagem vem como data URL. */
  setCoverImage(folderName: string, side: CoverSide, dataUrl: string): Promise<SetCoverImageResult>
  /** Tira a imagem da capa ou da contracapa. Devolve a data, para desfazer. */
  removeCoverImage(folderName: string, side: CoverSide): Promise<RemoveCoverImageResult>
  /** Desfaz a retirada (a data é a que removeCoverImage devolveu). */
  restoreCoverImage(folderName: string, side: CoverSide, removedAt: string): Promise<RestoreCoverImageResult>
  /** Põe o livro em outra estante de Meus livros (Em andamento, Concluídos, Arquivados). */
  moveBookToShelf(folderName: string, shelf: Shelf): Promise<MoveBookToShelfResult>
  /** Move o livro para a lixeira do Inkbound. Devolve um "trashId" para desfazer. */
  trashBook(folderName: string): Promise<TrashBookResult>
  /** Traz um livro de volta da lixeira. */
  restoreBook(trashId: string): Promise<RestoreBookResult>
  /** Quantas cópias de segurança automáticas o livro tem. */
  getSafetyCopyInfo(folderName: string): Promise<SafetyCopyInfoResult>
  /** Troca o arquivo do livro pela cópia de segurança íntegra mais recente. */
  restoreSafetyCopy(folderName: string): Promise<RestoreSafetyCopyResult>

  /** Pasta de backup escolhida, último backup e se a pasta está acessível agora. */
  getBackupStatus(): Promise<BackupStatus>
  /** Abre a janela do Windows para escolher a pasta dos backups. */
  chooseBackupFolder(): Promise<ChooseBackupDirResult>
  /** Faz um backup da biblioteca inteira na pasta escolhida. */
  runBackup(): Promise<RunBackupResult>
  /**
   * "Salvar uma cópia para ler…": pergunta a pasta (janela do Windows) e salva lá os
   * livros em PDF e .txt. null = todos os livros; o nome da pasta do livro = só ele.
   */
  saveReadableCopy(folderName: string | null): Promise<SaveReadableCopyResult>
  /** Abre no Explorer a pasta da última cópia para ler salva. */
  openReadableCopyFolder(): Promise<void>
  /** Abre um site no navegador dela, fora do app (só http e https). Devolve se abriu. */
  openLink(url: string): Promise<boolean>

  // Estrutura do livro (árvore ESTRUTURA): partes, capítulos e cenas.
  // Títulos e textos são de um idioma (um dos idiomas do livro): as versões são independentes.

  /** A árvore completa, sem os itens na lixeira, com títulos e palavras de um idioma. */
  getStructure(folderName: string, language: Language): Promise<StructureResult>
  /** Nova parte, no fim do livro. */
  addPart(folderName: string): Promise<AddItemResult>
  /** Novo capítulo no fim do livro (partId null) ou de uma parte. Já nasce com a primeira cena. */
  addChapter(folderName: string, partId: string | null): Promise<AddItemResult>
  /** Nova cena, no fim de um capítulo. */
  addScene(folderName: string, chapterId: string): Promise<AddItemResult>
  /** Troca o título de um item num idioma ('' volta ao nome padrão, ex.: "Capítulo 3"). */
  renameItem(folderName: string, language: Language, itemId: string, title: string): Promise<StructureChangeResult>
  /** Sobe ou desce o item um lugar entre os irmãos. */
  moveItem(folderName: string, itemId: string, direction: 'up' | 'down'): Promise<StructureChangeResult>
  /** O que vai junto se o item for excluído: capítulos, cenas e palavras (para a confirmação). */
  getTrashSummary(folderName: string, itemId: string): Promise<TrashSummaryResult>
  /** Manda o item, com o que está dentro dele, para a lixeira. */
  trashItem(folderName: string, itemId: string): Promise<TrashItemResult>
  /** A lixeira do livro: uma entrada por exclusão que dá para restaurar, a mais recente primeiro. */
  listTrash(folderName: string, language: Language): Promise<TrashListResult>
  /** O resto da lixeira: personagens, lugares, eventos, notas e comentários (do idioma), o mais recente primeiro. */
  listTrashedRecords(folderName: string, language: Language): Promise<TrashedRecordsResult>
  /** Tira da lixeira um personagem, lugar, evento, nota ou comentário (com a data da exclusão). */
  restoreTrashedRecord(folderName: string, kind: RecordKind, id: string, deletedAt: string): Promise<RestoreRecordResult>
  /** Desfaz uma exclusão (com a "deletedAt" devolvida por trashItem). */
  restoreItem(folderName: string, itemId: string, deletedAt: string): Promise<StructureChangeResult>

  // Texto das cenas, num idioma.

  /** O Brainstorm do livro (uma página só, sem idioma). */
  getBrainstorm(folderName: string): Promise<BrainstormResult>
  /** Salva o Brainstorm do livro. As palavras são contadas no processo principal. */
  saveBrainstorm(folderName: string, doc: RichTextDoc): Promise<SaveBrainstormResult>
  /** Os comentários do livro num idioma (abertos e resolvidos), com o lugar de cada trecho no texto. */
  listBookComments(folderName: string, language: Language): Promise<BookCommentsResult>
  /** As referências do livro num idioma (links no texto), na ordem do livro, com o lugar de cada trecho. */
  listBookReferences(folderName: string, language: Language): Promise<BookReferencesResult>
  /** Busca rápida: os parágrafos do manuscrito (num idioma) onde o texto aparece, sem diferenciar maiúsculas nem acentos. */
  searchText(folderName: string, language: Language, query: string): Promise<TextSearchResult>
  /** Os comentários de uma cena num idioma (fora da lixeira). */
  listComments(folderName: string, language: Language, sceneId: string): Promise<CommentListResult>
  /** Cria um comentário num trecho da cena. A marca no texto é posta pela tela. */
  addComment(folderName: string, language: Language, sceneId: string, input: NewCommentInput): Promise<SaveCommentResult>
  /** Muda o tipo e o texto de um comentário. */
  editComment(folderName: string, id: string, input: CommentEditInput): Promise<SaveCommentResult>
  /** Resolve (true) ou reabre (false) um comentário. */
  resolveComment(folderName: string, id: string, resolved: boolean): Promise<SaveCommentResult>
  /** Põe um comentário na lixeira. Devolve a data da exclusão, para o Desfazer. */
  trashComment(folderName: string, id: string): Promise<TrashCommentResult>
  /** Desfaz a exclusão de um comentário. */
  restoreComment(folderName: string, id: string, deletedAt: string): Promise<RestoreCommentResult>

  // Personagens do livro (valem para os dois idiomas).

  /** Os personagens do livro (fora da lixeira). */
  listCharacters(folderName: string): Promise<CharacterListResult>
  /** Cria um personagem sem nome, com Idade, Espécie e Ocupação para preencher. */
  addCharacter(folderName: string, name?: string): Promise<SaveCharacterResult>
  /** Grava a ficha inteira de um personagem (o salvamento automático da ficha). */
  saveCharacter(folderName: string, id: string, input: CharacterInput): Promise<SaveCharacterResult>
  /** Põe um personagem na lixeira. Devolve a data da exclusão, para o Desfazer. */
  trashCharacter(folderName: string, id: string): Promise<TrashCharacterResult>
  /** Desfaz a exclusão de um personagem. */
  restoreCharacter(folderName: string, id: string, deletedAt: string): Promise<RestoreCharacterResult>
  /** Liga dois personagens (aparece nas duas fichas). Devolve os personagens de novo. */
  relateCharacters(folderName: string, relation: RelationInput): Promise<RelationChangeResult>
  /** Tira uma relação. Devolve os personagens de novo e a relação como estava (para o Desfazer). */
  unrelateCharacters(folderName: string, relationId: string): Promise<RelationChangeResult>
  /** Põe no retrato a imagem que ela escolheu (um data URL; é reduzida e guardada no livro). */
  choosePortrait(folderName: string, id: string, dataUrl: string): Promise<PortraitResult>
  /** Troca a imagem do retrato pela de um data URL, ou tira (null) — usado por "Tirar" e pelo Desfazer. */
  setPortrait(folderName: string, id: string, dataUrl: string | null): Promise<PortraitResult>
  /**
   * Em quais capítulos (num idioma) aparecem estes nomes (o nome e os apelidos de um
   * personagem, como estão na ficha): palavra inteira, escrita igual.
   */
  findAppearances(folderName: string, language: Language, names: string[]): Promise<AppearancesResult>

  // Lugares do livro (valem para os dois idiomas). As aparições usam findAppearances.

  /** Os lugares do livro (fora da lixeira). */
  listPlaces(folderName: string): Promise<PlaceListResult>
  /** Cria um lugar sem nome e sem informações. */
  addPlace(folderName: string): Promise<SavePlaceResult>
  /** Grava a ficha inteira de um lugar (o salvamento automático da ficha). */
  savePlace(folderName: string, id: string, input: PlaceInput): Promise<SavePlaceResult>
  /** Põe um lugar na lixeira. Devolve a data da exclusão, para o Desfazer. */
  trashPlace(folderName: string, id: string): Promise<TrashPlaceResult>
  /** Desfaz a exclusão de um lugar. */
  restorePlace(folderName: string, id: string, deletedAt: string): Promise<RestorePlaceResult>

  // Corretor gramatical (G1): a LanguageTool neste computador (nada sai dele).

  /** Se o corretor está instalado, ligando, pronto... */
  grammarStatus(): Promise<GrammarStatus>
  /** Revisa um texto (um parágrafo) num idioma do livro. Liga o corretor antes, se preciso. */
  checkGrammar(text: string, language: Language): Promise<GrammarCheckResult>
  /**
   * O que não é erro neste livro (G3): ignorados, dicionário, regras desligadas e os nomes.
   * scope: a pasta do livro, ou null = o Stories Board e o Commonplace (ajuste 25).
   */
  getGrammarWords(scope: GrammarScope): Promise<GrammarWordsResult>
  /** Guarda um "Ignorar", uma palavra do dicionário ou uma regra desligada. */
  addGrammarException(scope: GrammarScope, input: GrammarExceptionInput): Promise<AddGrammarExceptionResult>
  /** Tira da lista (o erro volta a aparecer). */
  removeGrammarException(scope: GrammarScope, id: string): Promise<RemoveGrammarExceptionResult>

  // Ilustrações do livro (D8a): a imagem é a mesma nos dois idiomas; a legenda, uma por idioma.

  /** As ilustrações do livro (fora da lixeira), com a miniatura. */
  listIllustrations(folderName: string): Promise<IllustrationListResult>
  /** A imagem inteira de uma ilustração (a lista só traz a miniatura), para o manuscrito. */
  getIllustrationImage(folderName: string, id: string): Promise<IllustrationImageResult>
  /** Guarda uma imagem nova (data URL do arquivo escolhido; reduzida no main), no começo do livro. */
  addIllustration(folderName: string, dataUrl: string, name: string): Promise<SaveIllustrationResult>
  /** Grava o nome, o jeito de mostrar, o lugar e as legendas. */
  saveIllustration(folderName: string, id: string, input: IllustrationInput): Promise<SaveIllustrationResult>
  /** A ordem nova das ilustrações de um lugar (null = o começo do livro). */
  reorderIllustrations(folderName: string, afterId: string | null, ids: string[]): Promise<ReorderIllustrationsResult>
  /** Põe uma ilustração na lixeira. Devolve a data da exclusão, para o Desfazer. */
  trashIllustration(folderName: string, id: string): Promise<TrashIllustrationResult>
  /** Desfaz a exclusão de uma ilustração. */
  restoreIllustration(folderName: string, id: string, deletedAt: string): Promise<RestoreIllustrationResult>

  // Notas do livro (valem para os dois idiomas).

  /** As notas do livro (fora da lixeira), as mais novas primeiro. */
  listNotes(folderName: string): Promise<NoteListResult>
  /** Cria uma nota vazia (o cartão abre em edição). */
  addNote(folderName: string): Promise<SaveNoteResult>
  /** Grava uma nota inteira, o texto e as ligações (o salvamento automático do cartão). */
  saveNote(folderName: string, id: string, input: NoteInput): Promise<SaveNoteResult>
  /** Põe uma nota na lixeira. Devolve a data da exclusão, para o Desfazer. */
  trashNote(folderName: string, id: string): Promise<TrashNoteResult>
  /** Desfaz a exclusão de uma nota. */
  restoreNote(folderName: string, id: string, deletedAt: string): Promise<RestoreNoteResult>

  // Linha do tempo do livro (vale para os dois idiomas).

  /** Os eventos do livro, na ordem da linha do tempo (ano, depois a ordem no ano), e o ano do marco. */
  listTimeline(folderName: string): Promise<TimelineListResult>
  /** A nova ordem dos eventos de um ano (todos os daquele ano, na ordem nova). */
  reorderTimeline(folderName: string, year: number, ids: string[]): Promise<ReorderTimelineResult>
  /** Põe o marco "A história começa" num ano, ou tira (null). */
  setStoryStart(folderName: string, year: number | null): Promise<StoryStartResult>
  /** Troca a palavra que a linha do tempo usa no lugar de "Ano" ('' = "Ano"). */
  setYearWord(folderName: string, word: string): Promise<YearWordResult>
  /** Cria um evento sem título no ano pedido (sem ano: o do último evento, ou 0). */
  addTimelineEvent(folderName: string, year?: number): Promise<SaveTimelineEventResult>
  /** Grava o evento inteiro (o salvamento automático do painel). */
  saveTimelineEvent(folderName: string, id: string, input: TimelineEventInput): Promise<SaveTimelineEventResult>
  /** Põe um evento na lixeira. Devolve a data da exclusão, para o Desfazer. */
  trashTimelineEvent(folderName: string, id: string): Promise<TrashTimelineEventResult>
  /** Desfaz a exclusão de um evento. */
  restoreTimelineEvent(folderName: string, id: string, deletedAt: string): Promise<RestoreTimelineEventResult>
  /** O texto de uma cena, no formato do editor. */
  getSceneText(folderName: string, language: Language, sceneId: string): Promise<SceneTextResult>
  /** Grava o texto de uma cena. As palavras são contadas no processo principal. */
  saveSceneText(folderName: string, language: Language, sceneId: string, doc: RichTextDoc): Promise<SaveSceneTextResult>

  // Histórico de versões do texto de uma cena, num idioma.

  /** Como o texto está agora e as versões guardadas, a mais recente primeiro. */
  getSceneHistory(folderName: string, language: Language, sceneId: string): Promise<SceneHistoryResult>
  /** O texto de uma versão guardada. */
  getSceneVersion(folderName: string, language: Language, sceneId: string, versionId: number): Promise<SceneVersionResult>
  /** Guarda o texto atual como uma versão com nome. */
  nameSceneVersion(folderName: string, language: Language, sceneId: string, name: string): Promise<StructureChangeResult>
  /** Volta o texto para uma versão guardada; o texto atual vira a versão "Antes de restaurar". */
  restoreSceneVersion(
    folderName: string,
    language: Language,
    sceneId: string,
    versionId: number
  ): Promise<StructureChangeResult>
}
