import { useCallback, useEffect, useState } from 'react'
import {
  ALL_SHEETS,
  originKey,
  PENNANT_COLORS,
  pennantOf,
  type GuildFlags,
  type GuildName,
  type GuildNameInput,
  type GuildPennants,
  type PennantColor
} from '../../../../shared/guild'
import { useToast } from '../../components/Toast'
import { useNavigation } from '../../navigation/NavigationProvider'
import type { Route } from '../../navigation/routes'
import { useLibraryData } from '../library/LibraryDataProvider'
import { FlagPicker } from './FlagPicker'
import { COMMON_ORIGINS, flagOf } from './flags'
import { GuildCapture } from './GuildCapture'
import { GuildFlag } from './GuildFlag'
import { drawName, groupByOrigin, hasOrigin, lineFor, listOrigins, matchesUse, type UseFilter } from './guildList'
import { NameCard } from './NameCard'
import { ORIGIN_LIST_ID } from './NameFields'
import { PasteList } from './PasteList'
import styles from './GuildScreen.module.css'

// A Guild (ajuste 43): a lista de nomes para os personagens, uma folha por origem, com a
// bandeira numa flâmula. Ao lado, a busca e os filtros. Clicar num nome abre a carteirinha.
// Os filtros e o nome aberto ficam na rota: o Alt+← volta à lista como estava.

type GuildRoute = Extract<Route, { name: 'guild' }>

type State =
  | { status: 'loading' }
  | { status: 'ok'; names: GuildName[]; flags: GuildFlags; pennants: GuildPennants }
  | { status: 'failed'; message: string }

const failed = (error: unknown) => ({ status: 'failed' as const, message: String(error) })

export function GuildScreen({ route }: { route: GuildRoute }) {
  const { navigate, replace } = useNavigation()
  const { reload: reloadCounts } = useLibraryData()
  const showToast = useToast()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [search, setSearch] = useState('')
  const [pasting, setPasting] = useState(false)
  const [flagFor, setFlagFor] = useState<string | null>(null)
  const [drawn, setDrawn] = useState(false)

  const load = useCallback(async () => {
    setState(await window.inkbound.getGuild().catch(failed))
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (state.status === 'loading') return null
  if (state.status === 'failed') {
    return (
      <p className={styles.failure} role="alert">
        Não foi possível ler a Guild. {state.message}
      </p>
    )
  }

  const { names, flags, pennants } = state
  const use = route.use ?? null
  const origin = route.origin ?? null
  const origins = listOrigins(names)
  const groups = groupByOrigin(names, { use, origin, search })
  const open = names.find((name) => name.id === route.nameId) ?? null
  const suggestions = [...origins, ...COMMON_ORIGINS.filter((item) => !origins.some((own) => originKey(own) === originKey(item)))]

  const filterBy = (next: { use?: UseFilter; origin?: string }) => replace({ name: 'guild', ...next })
  const show = (nameId: string | undefined) => replace({ ...route, nameId })

  async function refresh() {
    await Promise.all([load(), reloadCounts()])
  }

  async function add(inputs: GuildNameInput[]): Promise<boolean> {
    const result = await window.inkbound.addGuildNames(inputs).catch(failed)
    if (result.status === 'failed') {
      showToast(`Não foi possível guardar. ${result.message}`, { tone: 'error' })
      return false
    }
    // Volta à lista inteira: o nome que acabou de entrar sempre aparece.
    setSearch('')
    filterBy({})
    await refresh()
    const id = result.ids[0]
    const single = inputs.length === 1 && id !== undefined
    const message = single
      ? result.added === 1
        ? `“${inputs[0]!.name}” entrou na Guild.`
        : `“${inputs[0]!.name}” já estava na Guild. O que era novo foi juntado.`
      : [
          result.added > 0 && `${result.added} ${result.added === 1 ? 'nome novo' : 'nomes novos'}`,
          result.merged > 0 && `${result.merged} ${result.merged === 1 ? 'juntado' : 'juntados'} aos que já existiam`
        ]
          .filter(Boolean)
          .join(' e ') + '.'
    showToast(message, single ? { action: { label: 'Ver', onClick: () => replace({ name: 'guild', nameId: id }) } } : undefined)
    return true
  }

  async function edit(id: string, input: GuildNameInput): Promise<boolean> {
    const result = await window.inkbound.editGuildName(id, input).catch(failed)
    if (result.status === 'failed') {
      showToast(`Não foi possível salvar. ${result.message}`, { tone: 'error' })
      return false
    }
    await load()
    return true
  }

  async function trash(name: GuildName) {
    const result = await window.inkbound.trashGuildName(name.id).catch(failed)
    if (result.status === 'failed') {
      showToast(`Não foi possível excluir. ${result.message}`, { tone: 'error' })
      return
    }
    show(undefined)
    await refresh()
    showToast(`“${name.name}” saiu da Guild.`, {
      action: {
        label: 'Desfazer',
        onClick: () =>
          void window.inkbound
            .restoreGuildName(name.id, result.deletedAt)
            .catch(failed)
            .then(async (undone) => {
              if (undone.status === 'failed') showToast(`Não foi possível desfazer. ${undone.message}`, { tone: 'error' })
              else await refresh()
            })
      }
    })
  }

  async function chooseFlag(forOrigin: string, code: string) {
    // A sugerida não precisa ficar guardada.
    const flag = code === flagOf(forOrigin, {}) ? null : code
    const result = await window.inkbound.setGuildFlag(forOrigin, flag).catch(failed)
    setFlagFor(null)
    if (result.status === 'failed') showToast(`Não foi possível trocar a bandeira. ${result.message}`, { tone: 'error' })
    else await load()
  }

  async function chooseColor(forOrigin: string, color: PennantColor) {
    const result = await window.inkbound.setGuildPennant(forOrigin, color).catch(failed)
    if (result.status === 'failed') showToast(`Não foi possível trocar a cor. ${result.message}`, { tone: 'error' })
    else await load()
  }

  // A cor de uma folha passa a ser a de todas. As que tinham outra voltam com "Desfazer".
  async function chooseColorEverywhere(color: PennantColor) {
    const before = Object.entries(pennants).filter(([key]) => key !== ALL_SHEETS)
    const beforeAll = pennants[ALL_SHEETS] ?? PENNANT_COLORS[0]
    const result = await window.inkbound.setGuildPennant(null, color).catch(failed)
    if (result.status === 'failed') {
      showToast(`Não foi possível trocar a cor. ${result.message}`, { tone: 'error' })
      return
    }
    setFlagFor(null)
    await load()
    const undo = async () => {
      const steps: [string | null, PennantColor][] = [[null, beforeAll], ...before]
      for (const [key, old] of steps) {
        const undone = await window.inkbound.setGuildPennant(key, old).catch(failed)
        if (undone.status === 'failed') {
          showToast(`Não foi possível desfazer. ${undone.message}`, { tone: 'error' })
          break
        }
      }
      await load()
    }
    showToast('Todas as flâmulas estão com a mesma cor.', { action: { label: 'Desfazer', onClick: () => void undo() } })
  }

  async function createCharacter(name: GuildName, folderName: string) {
    const result = await window.inkbound.addCharacter(folderName, name.name).catch(failed)
    if (result.status === 'failed') {
      showToast(`Não foi possível criar o personagem. ${result.message}`, { tone: 'error' })
      return
    }
    navigate({ name: 'book', folderName, view: 'characters', characterId: result.character.id })
  }

  function draw() {
    const next = drawName(names, open?.id ?? null)
    if (!next) return
    setDrawn(true)
    show(next.id)
  }

  const count = (nextUse: UseFilter | null, nextOrigin: string | null) =>
    names.filter((name) => matchesUse(name, nextUse) && (nextOrigin === null || hasOrigin(name, nextOrigin))).length

  const filterButton = (label: string, total: number, pressed: boolean, next: { use?: UseFilter; origin?: string }) => (
    <button key={label} type="button" className={styles.filter} aria-pressed={pressed} onClick={() => filterBy(next)}>
      <span className={styles.filterName}>{label}</span>
      <span className={styles.count}>{total}</span>
    </button>
  )
  const keepUse = use ? { use } : {}
  const keepOrigin = origin !== null ? { origin } : {}

  return (
    <>
      <datalist id={ORIGIN_LIST_ID}>
        {suggestions.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>

      <div className={styles.capture}>
        <GuildCapture
          // Mudou o filtro: o campo fechado passa a sugerir a outra origem.
          defaultOrigin={origin ?? ''}
          canDraw={names.length > 1}
          onSave={(input) => add([input])}
          onDraw={draw}
          onPaste={() => setPasting(true)}
        />
      </div>

      {names.length === 0 ? (
        <p className={styles.welcome}>
          Ainda não há nomes por aqui. Escreva o primeiro no campo acima ou cole uma lista que você já tem.
        </p>
      ) : (
        <div className={styles.columns}>
          <nav className={styles.index} aria-label="Filtros dos nomes">
            <input
              type="search"
              className={styles.search}
              value={search}
              placeholder="Nome ou significado"
              aria-label="Procurar um nome"
              onChange={(event) => setSearch(event.target.value)}
            />
            <div className={styles.filters}>
              {filterButton('Todos', count(null, origin), use === null, keepOrigin)}
              {filterButton('Não usados', count('free', origin), use === 'free', { ...keepOrigin, use: 'free' })}
              {filterButton('Já usados', count('used', origin), use === 'used', { ...keepOrigin, use: 'used' })}
            </div>
            <h2 className={styles.label}>Origem</h2>
            <div className={`${styles.filters} ${styles.origins}`}>
              {filterButton('Todas', count(use, null), origin === null, keepUse)}
              {origins.map((item) =>
                filterButton(item, count(use, item), origin !== null && originKey(origin) === originKey(item), { ...keepUse, origin: item })
              )}
              {(count(null, '') > 0 || origin === '') && filterButton('Sem origem', count(use, ''), origin === '', { ...keepUse, origin: '' })}
            </div>
          </nav>

          <div className={styles.sheets}>
            {groups.map((group) => (
              <section key={group.origin} className={styles.sheet} aria-label={group.origin || 'Sem origem'}>
                <button
                  type="button"
                  className={styles.flag}
                  title={group.origin === '' ? 'Trocar a cor da flâmula' : 'Trocar a bandeira ou a cor'}
                  aria-label={group.origin === '' ? 'Trocar a cor de Sem origem' : `Trocar a bandeira de ${group.origin}`}
                  onClick={() => setFlagFor(group.origin)}
                >
                  <GuildFlag
                    code={flagOf(group.origin, flags)}
                    width={76}
                    frame="pennant"
                    color={pennantOf(group.origin, pennants)}
                  />
                </button>
                <header className={styles.sheetHead}>
                  <h2 className={styles.sheetTitle}>{group.origin || 'Sem origem'}</h2>
                  <span className={styles.sheetCount}>
                    {group.names.length} {group.names.length === 1 ? 'nome' : 'nomes'}
                  </span>
                </header>
                <div className={styles.names}>
                  {group.names.map((name) => (
                    <NameRow
                      key={name.id}
                      name={name}
                      line={lineFor(name, group.origin)}
                      onOpen={() => {
                        setDrawn(false)
                        show(name.id)
                      }}
                    />
                  ))}
                </div>
              </section>
            ))}
            {groups.length === 0 && (
              <p className={styles.none}>
                {search.trim() ? `Nenhum nome encontrado com “${search.trim()}”.` : 'Nenhum nome por aqui.'}
              </p>
            )}
          </div>
        </div>
      )}

      {open && (
        <NameCard
          key={open.id}
          name={open}
          flags={flags}
          drawn={drawn}
          onDrawAnother={draw}
          onSave={(input) => edit(open.id, input)}
          onTrash={() => void trash(open)}
          onCreateCharacter={(folderName) => void createCharacter(open, folderName)}
          onOpenCharacter={(folderName, characterId) => navigate({ name: 'book', folderName, view: 'characters', characterId })}
          onClose={() => show(undefined)}
        />
      )}
      {pasting && <PasteList names={names} defaultOrigin={origin ?? ''} onSave={add} onClose={() => setPasting(false)} />}
      {flagFor !== null && (
        <FlagPicker
          origin={flagFor}
          current={flagOf(flagFor, flags)}
          color={pennantOf(flagFor, pennants)}
          sameEverywhere={[...origins, '', ALL_SHEETS].every((item) => pennantOf(item, pennants) === pennantOf(flagFor, pennants))}
          onChoose={(code) => void chooseFlag(flagFor, code)}
          onColor={(color) => void chooseColor(flagFor, color)}
          onColorEverywhere={() => void chooseColorEverywhere(pennantOf(flagFor, pennants))}
          onClose={() => setFlagFor(null)}
        />
      )}
    </>
  )
}

function NameRow({ name, line, onOpen }: { name: GuildName; line: string; onOpen(): void }) {
  // Um nome em vários livros mostra o primeiro e quantos são os outros.
  const titles = [...new Set(name.uses.map((use) => use.bookTitle))]
  return (
    <button type="button" className={styles.name} onClick={onOpen}>
      <span className={styles.nameText}>
        {name.name}
        {name.variations.length > 0 && <span className={styles.variations}> / {name.variations.join(' / ')}</span>}
      </span>
      {line && <span className={styles.meaning}>{line}</span>}
      {titles.length > 0 && (
        <span className={styles.used}>
          <svg width="10" height="13" viewBox="0 0 10 13" aria-hidden="true">
            <path d="M0 0H10V13L5 9.5L0 13Z" fill="currentColor" />
          </svg>
          {titles[0]}
          {titles.length > 1 && ` e mais ${titles.length - 1}`}
        </span>
      )}
    </button>
  )
}
