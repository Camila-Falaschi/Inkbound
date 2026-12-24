import { useCallback, useEffect, useState } from 'react'
import { characterName, type BookCharacter, type RelationInput } from '../../../../shared/characters'
import { PlusIcon, SearchIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { readImageFile } from '../../lib/image-file'
import { useNavigation } from '../../navigation/NavigationProvider'
import type { BookRoute } from '../../navigation/routes'
import { BookUnavailable } from '../book/OverviewScreen'
import { useOpenBook } from '../book/OpenBookProvider'
import { Avatar } from './Avatar'
import { CharacterPage } from './CharacterPage'
import { filterCharacters, groupCharacters } from './people'
import { useCharacterSaver } from './useCharacterSaver'
import styles from './CharactersScreen.module.css'

// Tela "Personagens" do livro (design: Characters.dc.html). À esquerda, a lista com a
// busca, dividida em Principais e Secundários; à direita, a ficha do personagem
// escolhido (sem escolha, o primeiro da lista). O escolhido fica na rota (com replace).
// A tela guarda os personagens; a ficha muda direto aqui, e o salvamento automático grava.

type CharactersRoute = Extract<BookRoute, { view: 'characters' }>

type ListState =
  | { status: 'loading' }
  | { status: 'ok'; characters: BookCharacter[] }
  | { status: 'failed'; message: string }

export function CharactersScreen({ route }: { route: CharactersRoute }) {
  const { folderName, state: bookState } = useOpenBook()
  const { navigate, replace } = useNavigation()
  const showToast = useToast()
  const [list, setList] = useState<ListState>({ status: 'loading' })
  const [search, setSearch] = useState('')
  const [created, setCreated] = useState<string | null>(null)
  const saver = useCharacterSaver(folderName)

  useEffect(() => {
    let current = true
    void window.inkbound
      .listCharacters(folderName)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
      .then((result) => {
        if (!current) return
        setList(
          result.status === 'ok'
            ? { status: 'ok', characters: result.characters }
            : { status: 'failed', message: result.message }
        )
      })
    return () => {
      current = false
    }
  }, [folderName])

  const put = useCallback((character: BookCharacter) => {
    setList((previous) => {
      if (previous.status !== 'ok') return previous
      const exists = previous.characters.some((item) => item.id === character.id)
      return {
        status: 'ok',
        characters: exists
          ? previous.characters.map((item) => (item.id === character.id ? character : item))
          : [...previous.characters, character]
      }
    })
  }, [])

  if (bookState.status === 'failed') return <BookUnavailable message={bookState.message} />

  const characters = list.status === 'ok' ? list.characters : []
  const groups = groupCharacters(filterCharacters(characters, search))
  const sorted = groupCharacters(characters)
  const selected =
    characters.find((character) => character.id === route.characterId) ?? sorted.main[0] ?? sorted.others[0] ?? null

  function select(id: string | undefined) {
    void saver.flush()
    setCreated(null) // o cursor vai para o nome só na primeira vez que a ficha nova abre
    replace({ ...route, characterId: id })
  }

  function change(next: BookCharacter) {
    put(next)
    saver.change(next)
  }

  async function add() {
    await saver.flush()
    const result = await window.inkbound
      .addCharacter(folderName)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível criar o personagem. ${result.message}`, { tone: 'error' })
      return
    }
    setSearch('')
    put(result.character)
    setCreated(result.character.id)
    replace({ ...route, characterId: result.character.id })
  }

  async function trash(character: BookCharacter) {
    await saver.flush()
    const result = await window.inkbound
      .trashCharacter(folderName, character.id)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível excluir o personagem. ${result.message}`, { tone: 'error' })
      return
    }
    setList((previous) =>
      previous.status === 'ok'
        ? { status: 'ok', characters: previous.characters.filter((item) => item.id !== character.id) }
        : previous
    )
    replace({ ...route, characterId: undefined })
    showToast(`“${characterName(character)}” foi para a lixeira.`, {
      action: {
        label: 'Desfazer',
        onClick: () =>
          void window.inkbound
            .restoreCharacter(folderName, character.id, result.deletedAt)
            .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
            .then((undone) => {
              if (undone.status !== 'restored') {
                showToast(`Não foi possível desfazer. ${undone.message}`, { tone: 'error' })
                return
              }
              put(character)
              replace({ ...route, characterId: character.id })
            })
      }
    })
  }

  // Criar ou tirar uma relação muda duas fichas: o main devolve os personagens de novo,
  // e daqui só as relações são trocadas (o resto da ficha pode ter mudanças a caminho).
  function takeRelations(fresh: BookCharacter[]) {
    const relations = new Map(fresh.map((character) => [character.id, character.relations]))
    setList((previous) =>
      previous.status === 'ok'
        ? {
            status: 'ok',
            characters: previous.characters.map((character) => ({
              ...character,
              relations: relations.get(character.id) ?? character.relations
            }))
          }
        : previous
    )
  }

  async function relate(relation: RelationInput): Promise<boolean> {
    const result = await window.inkbound
      .relateCharacters(folderName, relation)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível adicionar a relação. ${result.message}`, { tone: 'error' })
      return false
    }
    takeRelations(result.characters)
    return true
  }

  // O retrato (D7): só o retrato do personagem muda na lista (o resto da ficha pode ter
  // mudanças a caminho, no salvamento automático).
  function takePortrait(id: string, portrait: string | null) {
    setList((previous) =>
      previous.status === 'ok'
        ? { status: 'ok', characters: previous.characters.map((item) => (item.id === id ? { ...item, portrait } : item)) }
        : previous
    )
  }

  async function choosePortrait(character: BookCharacter, file: File) {
    const result = await readImageFile(file)
      .then((dataUrl) => window.inkbound.choosePortrait(folderName, character.id, dataUrl))
      .catch((error: unknown) => ({ status: 'failed' as const, message: (error as Error).message }))
    if (result.status === 'failed') {
      showToast(`Não foi possível pôr a imagem. ${result.message}`, { tone: 'error' })
      return
    }
    takePortrait(character.id, result.character.portrait)
  }

  async function removePortrait(character: BookCharacter) {
    const before = character.portrait
    const result = await window.inkbound
      .setPortrait(folderName, character.id, null)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status !== 'saved') {
      showToast(`Não foi possível tirar a imagem. ${result.message}`, { tone: 'error' })
      return
    }
    takePortrait(character.id, null)
    showToast('A imagem do retrato saiu.', {
      action: {
        label: 'Desfazer',
        onClick: () =>
          void window.inkbound
            .setPortrait(folderName, character.id, before)
            .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
            .then((undone) => {
              if (undone.status === 'saved') takePortrait(character.id, undone.character.portrait)
              else showToast('Não foi possível desfazer.', { tone: 'error' })
            })
      }
    })
  }

  async function unrelate(relationId: string, otherName: string) {
    const result = await window.inkbound
      .unrelateCharacters(folderName, relationId)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível tirar a relação. ${result.message}`, { tone: 'error' })
      return
    }
    takeRelations(result.characters)
    showToast(`A relação com “${otherName}” saiu.`, {
      action: { label: 'Desfazer', onClick: () => void relate(result.relation) }
    })
  }

  const rows = (items: BookCharacter[]) =>
    items.map((character) => (
      <button
        key={character.id}
        type="button"
        className={styles.row}
        aria-current={character.id === selected?.id ? 'true' : undefined}
        onClick={() => select(character.id)}
      >
        <Avatar id={character.id} name={character.name} portrait={character.portrait} size="small" />
        <span className={styles.rowText}>
          <span className={styles.rowName}>{characterName(character)}</span>
          {character.role.trim() && <span className={styles.rowRole}>{character.role.trim()}</span>}
        </span>
      </button>
    ))

  return (
    <div className={styles.screen}>
      <section className={styles.list} aria-label="Lista de personagens">
        <div className={styles.listHead}>
          <h1 className={styles.title}>Personagens</h1>
          {characters.length > 0 && <span className={styles.count}>{characters.length}</span>}
        </div>
        <button type="button" className={styles.newButton} onClick={() => void add()}>
          <PlusIcon size={14} />
          Novo personagem
        </button>
        {characters.length > 0 && (
          <label className={styles.search}>
            <SearchIcon size={14} />
            <input
              type="search"
              value={search}
              placeholder="Buscar personagem"
              aria-label="Buscar personagem"
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        )}
        <div className={styles.groups}>
          {groups.main.length > 0 && (
            <>
              <h2 className={styles.groupLabel}>Principais · {groups.main.length}</h2>
              {rows(groups.main)}
            </>
          )}
          {groups.others.length > 0 && (
            <>
              <h2 className={styles.groupLabel}>Secundários · {groups.others.length}</h2>
              {rows(groups.others)}
            </>
          )}
          {search.trim() !== '' && groups.main.length + groups.others.length === 0 && (
            <p className={styles.none}>Nenhum personagem com “{search.trim()}”.</p>
          )}
        </div>
      </section>

      <div className={styles.page}>
        {list.status === 'failed' && <p className={styles.error}>Não foi possível ler os personagens. {list.message}</p>}
        {list.status === 'ok' && !selected && (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>Nenhum personagem ainda.</p>
            <p>Crie o primeiro com “Novo personagem”, à esquerda.</p>
          </div>
        )}
        {selected && (
          <CharacterPage
            key={selected.id}
            character={selected}
            characters={characters}
            status={saver.status}
            focusName={selected.id === created}
            onChange={change}
            onTrash={() => void trash(selected)}
            onOpen={select}
            onRelate={(toId, label, backLabel) => relate({ fromId: selected.id, toId, label, backLabel })}
            onOpenTimeline={() => navigate({ name: 'book', folderName, view: 'timeline', characterId: selected.id })}
            onChoosePortrait={(file) => void choosePortrait(selected, file)}
            onRemovePortrait={() => void removePortrait(selected)}
            onUnrelate={(relationId) => {
              const relation = selected.relations.find((item) => item.id === relationId)
              const other = characters.find((item) => item.id === relation?.otherId)
              void unrelate(relationId, other ? characterName(other) : 'Sem nome')
            }}
          />
        )}
      </div>
    </div>
  )
}
