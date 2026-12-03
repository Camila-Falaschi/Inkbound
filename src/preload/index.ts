import { contextBridge, ipcRenderer } from 'electron'
import type { InkboundApi } from '../shared/api'

// O preload roda antes da tela carregar e é a única ponte entre ela e o main.
// Ele expõe uma API pequena e com nomes claros em window.inkbound.
// A tela nunca recebe o ipcRenderer em si: só estas funções.
const api: InkboundApi = {
  onCloseRequested: (callback) => {
    // A tela recebe só o aviso, sem o objeto do evento (que daria acesso ao ipcRenderer).
    const listener = () => callback()
    ipcRenderer.on('app:close-requested', listener)
    return () => ipcRenderer.removeListener('app:close-requested', listener)
  },
  answerClose: (answer) => ipcRenderer.send('app:close-answer', answer),
  toggleTheme: () => ipcRenderer.invoke('theme:toggle'),
  getAppearance: () => ipcRenderer.invoke('appearance:get'),
  setTheme: (theme) => ipcRenderer.invoke('theme:set', theme),
  setAccent: (accent) => ipcRenderer.invoke('appearance:set-accent', accent),
  getLibraryLocation: () => ipcRenderer.invoke('library:location'),
  listBooks: () => ipcRenderer.invoke('books:list'),
  getLibraryData: () => ipcRenderer.invoke('library-data:get'),
  restoreLibraryData: () => ipcRenderer.invoke('library-data:restore'),
  listFragments: () => ipcRenderer.invoke('fragments:list'),
  addFragment: (input) => ipcRenderer.invoke('fragments:add', input),
  editFragment: (id, input) => ipcRenderer.invoke('fragments:update', id, input),
  trashFragment: (id) => ipcRenderer.invoke('fragments:trash', id),
  restoreFragment: (id, deletedAt) => ipcRenderer.invoke('fragments:restore', id, deletedAt),
  getFragmentOfTheDay: () => ipcRenderer.invoke('fragments:of-the-day'),
  drawAnotherFragmentOfTheDay: () => ipcRenderer.invoke('fragments:another-of-the-day'),
  listSeeds: () => ipcRenderer.invoke('seeds:list'),
  addSeed: (input) => ipcRenderer.invoke('seeds:add', input),
  editSeed: (id, input) => ipcRenderer.invoke('seeds:update', id, input),
  trashSeed: (id) => ipcRenderer.invoke('seeds:trash', id),
  restoreSeed: (id, deletedAt) => ipcRenderer.invoke('seeds:restore', id, deletedAt),
  openSeedStory: (seedId) => ipcRenderer.invoke('seed-story:open', seedId),
  saveSeedStoryText: (seedId, doc) => ipcRenderer.invoke('seed-story:save-text', seedId, doc),
  saveSeedStoryDetails: (seedId, details) => ipcRenderer.invoke('seed-story:save-details', seedId, details),
  promoteSeed: (seedId) => ipcRenderer.invoke('seed-story:promote', seedId),
  getBookOverview: (folderName) => ipcRenderer.invoke('books:overview', folderName),
  createBook: (info) => ipcRenderer.invoke('books:create', info),
  updateBook: (folderName, info) => ipcRenderer.invoke('books:update', folderName, info),
  trashBook: (folderName) => ipcRenderer.invoke('books:trash', folderName),
  restoreBook: (trashId) => ipcRenderer.invoke('books:restore', trashId),
  getSafetyCopyInfo: (folderName) => ipcRenderer.invoke('books:safety-info', folderName),
  restoreSafetyCopy: (folderName) => ipcRenderer.invoke('books:restore-safety-copy', folderName),
  getBackupStatus: () => ipcRenderer.invoke('backup:status'),
  chooseBackupFolder: () => ipcRenderer.invoke('backup:choose-folder'),
  runBackup: () => ipcRenderer.invoke('backup:run'),
  getStructure: (folderName, language) => ipcRenderer.invoke('structure:get', folderName, language),
  addPart: (folderName) => ipcRenderer.invoke('structure:add-part', folderName),
  addChapter: (folderName, partId) => ipcRenderer.invoke('structure:add-chapter', folderName, partId),
  addScene: (folderName, chapterId) => ipcRenderer.invoke('structure:add-scene', folderName, chapterId),
  renameItem: (folderName, language, itemId, title) =>
    ipcRenderer.invoke('structure:rename', folderName, language, itemId, title),
  moveItem: (folderName, itemId, direction) => ipcRenderer.invoke('structure:move', folderName, itemId, direction),
  getTrashSummary: (folderName, itemId) => ipcRenderer.invoke('structure:trash-summary', folderName, itemId),
  trashItem: (folderName, itemId) => ipcRenderer.invoke('structure:trash', folderName, itemId),
  listTrash: (folderName, language) => ipcRenderer.invoke('structure:trash-list', folderName, language),
  listTrashedRecords: (folderName, language) => ipcRenderer.invoke('trash:list-records', folderName, language),
  restoreTrashedRecord: (folderName, kind, id, deletedAt) =>
    ipcRenderer.invoke('trash:restore-record', folderName, kind, id, deletedAt),
  restoreItem: (folderName, itemId, deletedAt) =>
    ipcRenderer.invoke('structure:restore', folderName, itemId, deletedAt),
  getBrainstorm: (folderName) => ipcRenderer.invoke('brainstorm:get', folderName),
  saveBrainstorm: (folderName, doc) => ipcRenderer.invoke('brainstorm:save', folderName, doc),
  listBookComments: (folderName, language) => ipcRenderer.invoke('comments:list-book', folderName, language),
  listBookReferences: (folderName, language) => ipcRenderer.invoke('references:list', folderName, language),
  searchText: (folderName, language, query) => ipcRenderer.invoke('search:text', folderName, language, query),
  listComments: (folderName, language, sceneId) => ipcRenderer.invoke('comments:list', folderName, language, sceneId),
  addComment: (folderName, language, sceneId, input) =>
    ipcRenderer.invoke('comments:add', folderName, language, sceneId, input),
  editComment: (folderName, id, input) => ipcRenderer.invoke('comments:update', folderName, id, input),
  resolveComment: (folderName, id, resolved) => ipcRenderer.invoke('comments:resolve', folderName, id, resolved),
  trashComment: (folderName, id) => ipcRenderer.invoke('comments:trash', folderName, id),
  restoreComment: (folderName, id, deletedAt) => ipcRenderer.invoke('comments:restore', folderName, id, deletedAt),
  listCharacters: (folderName) => ipcRenderer.invoke('characters:list', folderName),
  addCharacter: (folderName) => ipcRenderer.invoke('characters:add', folderName),
  saveCharacter: (folderName, id, input) => ipcRenderer.invoke('characters:save', folderName, id, input),
  trashCharacter: (folderName, id) => ipcRenderer.invoke('characters:trash', folderName, id),
  restoreCharacter: (folderName, id, deletedAt) => ipcRenderer.invoke('characters:restore', folderName, id, deletedAt),
  relateCharacters: (folderName, relation) => ipcRenderer.invoke('characters:relate', folderName, relation),
  unrelateCharacters: (folderName, relationId) => ipcRenderer.invoke('characters:unrelate', folderName, relationId),
  choosePortrait: (folderName, id) => ipcRenderer.invoke('characters:choose-portrait', folderName, id),
  setPortrait: (folderName, id, dataUrl) => ipcRenderer.invoke('characters:set-portrait', folderName, id, dataUrl),
  findAppearances: (folderName, language, names) =>
    ipcRenderer.invoke('characters:appearances', folderName, language, names),
  listPlaces: (folderName) => ipcRenderer.invoke('places:list', folderName),
  addPlace: (folderName) => ipcRenderer.invoke('places:add', folderName),
  savePlace: (folderName, id, input) => ipcRenderer.invoke('places:save', folderName, id, input),
  trashPlace: (folderName, id) => ipcRenderer.invoke('places:trash', folderName, id),
  restorePlace: (folderName, id, deletedAt) => ipcRenderer.invoke('places:restore', folderName, id, deletedAt),
  grammarStatus: () => ipcRenderer.invoke('grammar:status'),
  checkGrammar: (text, language) => ipcRenderer.invoke('grammar:check', text, language),
  getGrammarWords: (folderName) => ipcRenderer.invoke('grammar:words', folderName),
  addGrammarException: (folderName, input) => ipcRenderer.invoke('grammar:add-exception', folderName, input),
  removeGrammarException: (folderName, id) => ipcRenderer.invoke('grammar:remove-exception', folderName, id),
  listIllustrations: (folderName) => ipcRenderer.invoke('illustrations:list', folderName),
  getIllustrationImage: (folderName, id) => ipcRenderer.invoke('illustrations:image', folderName, id),
  addIllustration: (folderName, dataUrl, name) => ipcRenderer.invoke('illustrations:add', folderName, dataUrl, name),
  saveIllustration: (folderName, id, input) => ipcRenderer.invoke('illustrations:save', folderName, id, input),
  reorderIllustrations: (folderName, afterId, ids) => ipcRenderer.invoke('illustrations:reorder', folderName, afterId, ids),
  trashIllustration: (folderName, id) => ipcRenderer.invoke('illustrations:trash', folderName, id),
  restoreIllustration: (folderName, id, deletedAt) => ipcRenderer.invoke('illustrations:restore', folderName, id, deletedAt),
  listNotes: (folderName) => ipcRenderer.invoke('notes:list', folderName),
  addNote: (folderName) => ipcRenderer.invoke('notes:add', folderName),
  saveNote: (folderName, id, input) => ipcRenderer.invoke('notes:save', folderName, id, input),
  trashNote: (folderName, id) => ipcRenderer.invoke('notes:trash', folderName, id),
  restoreNote: (folderName, id, deletedAt) => ipcRenderer.invoke('notes:restore', folderName, id, deletedAt),
  listTimeline: (folderName) => ipcRenderer.invoke('timeline:list', folderName),
  reorderTimeline: (folderName, year, ids) => ipcRenderer.invoke('timeline:reorder', folderName, year, ids),
  setStoryStart: (folderName, year) => ipcRenderer.invoke('timeline:set-start', folderName, year),
  setYearWord: (folderName, word) => ipcRenderer.invoke('timeline:set-year-word', folderName, word),
  addTimelineEvent: (folderName, year) => ipcRenderer.invoke('timeline:add', folderName, year),
  saveTimelineEvent: (folderName, id, input) => ipcRenderer.invoke('timeline:save', folderName, id, input),
  trashTimelineEvent: (folderName, id) => ipcRenderer.invoke('timeline:trash', folderName, id),
  restoreTimelineEvent: (folderName, id, deletedAt) => ipcRenderer.invoke('timeline:restore', folderName, id, deletedAt),
  getSceneText: (folderName, language, sceneId) => ipcRenderer.invoke('text:get', folderName, language, sceneId),
  saveSceneText: (folderName, language, sceneId, doc) =>
    ipcRenderer.invoke('text:save', folderName, language, sceneId, doc),
  getSceneHistory: (folderName, language, sceneId) => ipcRenderer.invoke('history:get', folderName, language, sceneId),
  getSceneVersion: (folderName, language, sceneId, versionId) =>
    ipcRenderer.invoke('history:version', folderName, language, sceneId, versionId),
  nameSceneVersion: (folderName, language, sceneId, name) =>
    ipcRenderer.invoke('history:name', folderName, language, sceneId, name),
  restoreSceneVersion: (folderName, language, sceneId, versionId) =>
    ipcRenderer.invoke('history:restore', folderName, language, sceneId, versionId)
}

contextBridge.exposeInMainWorld('inkbound', api)
