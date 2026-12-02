import { useEffect, useState } from 'react'
import { characterName, compareCharacters, type BookCharacter } from '../../../../shared/characters'
import { CharactersIcon, ChevronLeftIcon, CloseIcon, SearchIcon } from '../../components/icons'
import { PanelToggle } from '../../components/PanelToggle'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useOpenBook } from '../book/OpenBookProvider'
import { useStructure } from '../manuscript/StructureProvider'
import { useAppearances } from './Appearances'
import { Avatar } from './Avatar'
import { appearanceSummary, filterCharacters, groupCharacters } from './people'
import styles from './CharactersPanel.module.css'

// Os personagens ao lado do manuscrito (design: Main.dc.html, painel "Character"), só
// para consultar enquanto escreve. Abre pelo botão "Personagens" da barra (um painel de
// cada vez, como o Brainstorm e o Commonplace). Mostra a lista com busca ou a ficha
// resumida de um personagem; "Abrir a ficha completa" leva à tela de Personagens.
// O personagem escolhido fica no StructureProvider (fechar e abrir volta nele).

/** O botão "Personagens" na barra do manuscrito. */
export function CharactersToggle() {
  const { charactersOpen, setCharactersOpen } = useStructure()
  return (
    <PanelToggle
      icon={<CharactersIcon size={14} />}
      label="Personagens"
      pressed={charactersOpen}
      titles={{ on: 'Fechar os personagens', off: 'Consultar os personagens sem sair do texto' }}
      onToggle={() => setCharactersOpen(!charactersOpen)}
    />
  )
}

type ListState =
  | { status: 'loading' }
  | { status: 'ok'; characters: BookCharacter[] }
  | { status: 'failed'; message: string }

export function CharactersPanel({ className }: { className?: string }) {
  const { folderName } = useOpenBook()
  const { panelCharacterId, showCharacter, setCharactersOpen, setCharacterNames } = useStructure()
  const { navigate } = useNavigation()
  const [list, setList] = useState<ListState>({ status: 'loading' })
  const [search, setSearch] = useState('')

  // Lê ao abrir. Os personagens só mudam na tela de Personagens; ao voltar de lá, o
  // painel é aberto de novo e lê o que mudou.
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

  // Com o painel aberto, os editores sublinham os nomes e apelidos no texto (P3b). Na
  // ordem da lista: se dois personagens tiverem o mesmo nome, vale o primeiro. Fechar o
  // painel limpa (a folha volta a ficar limpa).
  useEffect(() => {
    if (list.status !== 'ok') return
    const ordered = [...list.characters].sort(compareCharacters)
    const names = ordered.flatMap((character) =>
      [character.name, ...character.aliases].map((name) => ({ name, id: character.id }))
    )
    setCharacterNames(names)
  }, [list, setCharacterNames])
  useEffect(() => () => setCharacterNames([]), [setCharacterNames])

  const characters = list.status === 'ok' ? list.characters : []
  const selected = characters.find((character) => character.id === panelCharacterId) ?? null
  const groups = groupCharacters(filterCharacters(characters, search))

  return (
    <aside className={`${styles.panel} ${className ?? ''}`} aria-label="Personagens">
      <div className={styles.header}>
        {selected ? (
          <button type="button" className={styles.back} onClick={() => showCharacter(null)}>
            <ChevronLeftIcon size={13} />
            Todos
          </button>
        ) : (
          <span className={styles.title}>Personagens</span>
        )}
        <button
          type="button"
          className={styles.close}
          aria-label="Fechar os personagens"
          title="Fechar"
          onClick={() => setCharactersOpen(false)}
        >
          <CloseIcon size={13} />
        </button>
      </div>

      {list.status === 'failed' && <p className={styles.error}>Não foi possível ler os personagens. {list.message}</p>}

      {selected && (
        <Summary
          // Um personagem novo no painel conta as aparições na hora (sem a pausa de quem digita).
          key={selected.id}
          character={selected}
          characters={characters}
          onShow={(id) => showCharacter(id)}
          onOpenSheet={() => navigate({ name: 'book', folderName, view: 'characters', characterId: selected.id })}
        />
      )}

      {!selected && list.status === 'ok' && characters.length === 0 && (
        <div className={styles.empty}>
          <p>Nenhum personagem ainda.</p>
          <button
            type="button"
            className={styles.link}
            onClick={() => navigate({ name: 'book', folderName, view: 'characters' })}
          >
            Criar na tela de Personagens →
          </button>
        </div>
      )}

      {!selected && characters.length > 0 && (
        <>
          <label className={styles.search}>
            <SearchIcon size={14} />
            <input
              type="search"
              value={search}
              placeholder="Buscar personagem"
              aria-label="Buscar personagem no painel"
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className={styles.list}>
            {[
              { label: 'Principais', items: groups.main },
              { label: 'Secundários', items: groups.others }
            ].map(
              (group) =>
                group.items.length > 0 && (
                  <div key={group.label} className={styles.group}>
                    <span className={styles.groupLabel}>{group.label}</span>
                    {group.items.map((character) => (
                      <button
                        key={character.id}
                        type="button"
                        className={styles.row}
                        onClick={() => showCharacter(character.id)}
                      >
                        <Avatar id={character.id} name={character.name} portrait={character.portrait} size="small" />
                        <span className={styles.rowText}>
                          <span className={styles.rowName}>{characterName(character)}</span>
                          {character.role.trim() && <span className={styles.rowRole}>{character.role.trim()}</span>}
                        </span>
                      </button>
                    ))}
                  </div>
                )
            )}
            {search.trim() !== '' && groups.main.length + groups.others.length === 0 && (
              <p className={styles.none}>Nenhum personagem com “{search.trim()}”.</p>
            )}
          </div>
        </>
      )}
    </aside>
  )
}

interface SummaryProps {
  character: BookCharacter
  characters: BookCharacter[]
  onShow(id: string): void
  onOpenSheet(): void
}

/** A ficha resumida: inicial, nome, papel, informações preenchidas, primeira aparição, relações e notas. */
function Summary({ character, characters, onShow, onOpenSheet }: SummaryProps) {
  const { folderName } = useOpenBook()
  const { language } = useStructure()
  const { navigate } = useNavigation()
  const appearances = useAppearances(folderName, language, [character.name, ...character.aliases])
  const first = appearances.status === 'ok' ? (appearanceSummary(appearances.chapters)?.first ?? null) : null
  const byId = new Map(characters.map((other) => [other.id, other]))
  const fields = character.fields.filter((field) => field.value.trim() !== '')
  const relations = character.relations.filter((relation) => byId.has(relation.otherId))

  return (
    <div className={styles.summary}>
      <div className={styles.identity}>
        <Avatar id={character.id} name={character.name} portrait={character.portrait} size="medium" />
        <div className={styles.identityText}>
          <span className={styles.name}>{characterName(character)}</span>
          {character.role.trim() && <span className={styles.role}>{character.role.trim()}</span>}
        </div>
      </div>
      {character.summary.trim() && <p className={styles.line}>{character.summary.trim()}</p>}

      <dl className={styles.details}>
        {fields.map((field, index) => (
          <div key={index}>
            <dt>{field.label || 'Informação'}</dt>
            <dd>{field.value}</dd>
          </div>
        ))}
        <div>
          <dt>Primeira aparição</dt>
          <dd>
            {appearances.status === 'loading' && '…'}
            {appearances.status === 'failed' && '—'}
            {appearances.status === 'ok' &&
              (first?.sceneId ? (
                <button
                  type="button"
                  className={styles.link}
                  onClick={() =>
                    first.sceneId && navigate({ name: 'book', folderName, view: 'manuscript', sceneId: first.sceneId })
                  }
                >
                  Capítulo {first.number}
                </button>
              ) : (
                'ainda não aparece'
              ))}
          </dd>
        </div>
      </dl>

      {relations.length > 0 && (
        <div className={styles.relations}>
          <span className={styles.sectionLabel}>Relações</span>
          {relations.map((relation) => {
            const other = byId.get(relation.otherId)
            if (!other) return null
            return (
              <button key={relation.id} type="button" className={styles.relation} onClick={() => onShow(other.id)}>
                <Avatar id={other.id} name={other.name} portrait={other.portrait} size="small" />
                <span className={styles.relationName}>{characterName(other)}</span>
                {relation.label && <span className={styles.relationLabel}>{relation.label}</span>}
              </button>
            )
          })}
        </div>
      )}

      {character.notes.trim() && (
        <div className={styles.notes}>
          <span className={styles.sectionLabel}>Notas</span>
          <p>{character.notes.trim()}</p>
        </div>
      )}

      <div className={styles.divider} />
      <button type="button" className={styles.link} onClick={onOpenSheet}>
        Abrir a ficha completa →
      </button>
    </div>
  )
}
