import { useEffect, useRef, useState } from 'react'
import type { Fragment, FragmentInput, Tag } from '../../../../shared/library-data'
import { useToast } from '../../components/Toast'
import { useNavigation } from '../../navigation/NavigationProvider'
import { useLibraryData } from '../library/LibraryDataProvider'
import { EmptyNote } from '../library/LibraryDataScreen'
import { filterLabel, matchesTag, UNTAGGED, visibleFragments, wallRoute, type TagFilter } from './filters'
import { FragmentCapture } from './FragmentCapture'
import { FragmentCard } from './FragmentCard'
import { FragmentSheet } from './FragmentSheet'
import { TagIndex } from './TagIndex'
import { useFragments } from './useFragments'
import { useMasonryWall } from './useMasonryWall'
import styles from './CommonplaceScreen.module.css'

// O Commonplace (ajuste 42, design "Páginas claras"): o campo para guardar um fragmento; à
// esquerda, a busca e as tags (TagIndex); à direita, os papéis em colunas sem buracos, os
// mais novos primeiro (ajuste 17: cada cartão na coluna mais curta; ver useMasonryWall).
// Fica dentro da LibraryDataScreen, que só mostra o mural quando o banco abriu bem.
//
// O filtro é a tag. Ele vem da rota (ver filters.ts); mudar o filtro troca a rota sem criar
// um passo no Alt+←. A busca é da tela e procura no mural inteiro; escolher uma tag a limpa.
//
// Clicar num papel abre o fragmento grande por cima do mural (ajuste 41, FragmentSheet). Ele
// também fica na rota: Alt+← fecha, e o Início abre o mural já com um fragmento aberto.

interface CommonplaceScreenProps {
  filter: TagFilter
  /** O fragmento aberto grande (null = nenhum). */
  openId: string | null
}

export function CommonplaceScreen({ filter: wanted, openId }: CommonplaceScreenProps) {
  const { reload } = useLibraryData()
  const { navigate, replace } = useNavigation()
  const showToast = useToast()
  const { list, load, change, changeTags } = useFragments()
  const wallRef = useMasonryWall<HTMLDivElement>(3, 26, 330)
  const [query, setQuery] = useState('')

  const fragments = list.status === 'ok' ? list.fragments : []
  const tags = list.status === 'ok' ? list.tags : []
  // Uma tag que não existe mais (excluída, e a rota ficou no Alt+←) vale como Tudo.
  const filter = typeof wanted === 'number' && !tags.some((tag) => tag.id === wanted) ? null : wanted
  const visible = visibleFragments(fragments, filter, query, tags)
  const open = visible.find((fragment) => fragment.id === openId) ?? null

  // Ao fechar, o foco vai para o papel do último fragmento visto (que pode não ser o clicado,
  // depois das setas), e o mural rola até ele.
  const lastOpen = useRef(openId)
  useEffect(() => {
    const last = lastOpen.current
    lastOpen.current = openId
    if (last !== null && openId === null) {
      wallRef.current?.querySelector<HTMLElement>(`[data-fragment="${CSS.escape(last)}"]`)?.focus()
    }
  }, [openId, wallRef])

  // Se o filtro esconderia o fragmento, sai dele: guardar e não ver nada confunde.
  function keepVisible(fragment: Fragment) {
    setQuery('')
    if (!matchesTag(fragment, filter)) replace(wallRoute(null, openId ?? undefined))
  }

  // O fragmento novo entra no começo do mural.
  function added(fragment: Fragment) {
    change((fragments) => [fragment, ...fragments])
    keepVisible(fragment)
    void reload() // atualiza a contagem da sidebar
  }

  async function edit(id: string, input: FragmentInput): Promise<boolean> {
    const result = await window.inkbound
      .editFragment(id, input)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível salvar. ${result.message}`, { tone: 'error' })
      return false
    }
    const saved = result.fragment
    change((fragments) => fragments.map((fragment) => (fragment.id === saved.id ? saved : fragment)))
    keepVisible(saved)
    return true
  }

  // Excluir não pergunta: o fragmento vai para a lixeira e o aviso oferece Desfazer.
  async function trash(fragment: Fragment) {
    const result = await window.inkbound
      .trashFragment(fragment.id)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível excluir. ${result.message}`, { tone: 'error' })
      return
    }
    replace(wallRoute(filter)) // fecha a folha
    change((fragments) => fragments.filter((item) => item.id !== fragment.id))
    void reload()
    showToast('Fragmento na lixeira.', {
      action: { label: 'Desfazer', onClick: () => void restore(fragment.id, result.deletedAt) }
    })
  }

  // O Desfazer pode ser clicado depois de sair do Commonplace (o aviso continua na tela).
  // Lê a lista de novo: o fragmento volta ao lugar dele, pela data de criação.
  async function restore(id: string, deletedAt: string) {
    const result = await window.inkbound
      .restoreFragment(id, deletedAt)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível desfazer. ${result.message}`, { tone: 'error' })
      return
    }
    await load()
    void reload()
    showToast('O fragmento voltou para o mural.')
  }

  // --- Tags ---

  /** Cria uma tag, ou acha a que já existe com esse nome. null = não deu (o aviso já apareceu). */
  async function createTag(name: string): Promise<Tag | null> {
    const result = await window.inkbound
      .addTag(name)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível criar a tag. ${result.message}`, { tone: 'error' })
      return null
    }
    const { tag } = result
    changeTags((all) => (all.some((item) => item.id === tag.id) ? all : [...all, tag]))
    return tag
  }

  async function renameTag(tag: Tag, name: string): Promise<boolean> {
    const result = await window.inkbound
      .renameTag(tag.id, name)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível renomear. ${result.message}`, { tone: 'error' })
      return false
    }
    await load()
    return true
  }

  async function mergeTag(tag: Tag, into: Tag): Promise<boolean> {
    const result = await window.inkbound
      .mergeTag(tag.id, into.id)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível juntar. ${result.message}`, { tone: 'error' })
      return false
    }
    await load()
    replace(wallRoute(into.id))
    showToast(`“${tag.name}” agora faz parte de “${into.name}”.`)
    return true
  }

  // Como nos fragmentos: não pergunta, e o aviso oferece Desfazer.
  async function trashTag(tag: Tag) {
    const result = await window.inkbound
      .trashTag(tag.id)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível excluir a tag. ${result.message}`, { tone: 'error' })
      return
    }
    if (filter === tag.id) replace(wallRoute(null))
    await load()
    showToast(`Tag “${tag.name}” excluída. Os fragmentos dela continuam aqui.`, {
      action: { label: 'Desfazer', onClick: () => void restoreTag(tag, result.deletedAt) }
    })
  }

  async function restoreTag(tag: Tag, deletedAt: string) {
    const result = await window.inkbound
      .restoreTag(tag.id, deletedAt)
      .catch((error: unknown) => ({ status: 'failed' as const, message: String(error) }))
    if (result.status === 'failed') {
      showToast(`Não foi possível desfazer. ${result.message}`, { tone: 'error' })
      return
    }
    await load()
    showToast(`A tag “${tag.name}” voltou.`)
  }

  return (
    <div className={styles.commonplace}>
      <FragmentCapture
        tags={tags}
        defaultTagIds={typeof filter === 'number' ? [filter] : []}
        onCreateTag={createTag}
        onAdded={added}
      />

      {list.status === 'failed' && (
        <p className={styles.failure} role="alert">
          Não foi possível ler o Commonplace. {list.message}
        </p>
      )}
      {list.status === 'ok' && (
        <div className={styles.columns}>
          <TagIndex
            tags={tags}
            fragments={fragments}
            active={filter}
            query={query}
            onQuery={setQuery}
            onChoose={(tag) => {
              setQuery('')
              replace(wallRoute(tag))
            }}
            onRename={renameTag}
            onMerge={mergeTag}
            onTrash={(tag) => void trashTag(tag)}
          />
          <div className={styles.papers}>
            {visible.length === 0 && <EmptyNote>{emptyMessage(fragments.length, filter, query)}</EmptyNote>}
            <div ref={wallRef} className={styles.wall}>
              {visible.map((fragment) => (
                <FragmentCard
                  key={fragment.id}
                  fragment={fragment}
                  tags={tags}
                  onOpen={() => navigate(wallRoute(filter, fragment.id))}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {open && (
        <FragmentSheet
          fragment={open}
          visible={visible}
          tags={tags}
          filterLabel={filterLabel(filter, query, tags)}
          onShow={(id) => replace(wallRoute(filter, id))}
          onEdit={(input) => edit(open.id, input)}
          onCreateTag={createTag}
          onTrash={() => void trash(open)}
          onPinAsSeed={() => navigate({ name: 'seeds', fromFragment: open.id })}
          onClose={() => replace(wallRoute(filter))}
        />
      )}
    </div>
  )
}

// O aviso de mural vazio, de acordo com a busca e a tag.
function emptyMessage(total: number, filter: TagFilter, query: string): string {
  if (total === 0) return 'Ainda não há fragmentos. Escreva o primeiro no campo acima.'
  if (query.trim() !== '') return `Nada encontrado com “${query.trim()}”.`
  if (filter === UNTAGGED) return 'Todos os fragmentos já têm tag.'
  return 'Ainda não há nada nesta tag.'
}
