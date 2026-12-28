import { useEffect, useRef, useState } from 'react'
import { characterName, type BookCharacter } from '../../../../shared/characters'
import { CloseIcon, PlusIcon } from '../../components/icons'
import { useToast } from '../../components/Toast'
import { IMAGE_ACCEPT } from '../../lib/image-file'
import { NamePicker } from '../guild/NamePicker'
import { AliasField } from './AliasField'
import { Appearances } from './Appearances'
import { Avatar } from './Avatar'
import { InfoFields } from './InfoFields'
import { RelationPicker } from './RelationPicker'
import type { SaveStatus } from './useCharacterSaver'
import styles from './CharacterPage.module.css'

// A ficha de um personagem (Characters.dc.html): editada direto, sem botão de salvar.
// Cada mudança vai para onChange (a tela guarda e o salvamento automático grava).
// As relações têm canais próprios (onRelate/onUnrelate): mudam duas fichas de uma vez.
// As aparições (Appearances) são contadas no main, pelo nome e pelos apelidos da ficha.

interface Props {
  character: BookCharacter
  /** Todos os personagens do livro (para os nomes das relações e o quadrinho de adicionar). */
  characters: BookCharacter[]
  status: SaveStatus
  /** Pôr o cursor no nome ao abrir (personagem que acabou de ser criado). */
  focusName: boolean
  onChange(next: BookCharacter): void
  onTrash(): void
  /** Abre a ficha de outro personagem (clicar numa relação). */
  onOpen(id: string): void
  /** Cria uma relação deste personagem com outro; devolve se deu certo. */
  onRelate(toId: string, label: string, backLabel: string): Promise<boolean>
  onUnrelate(relationId: string): void
  /** Abre a linha do tempo só com os eventos deste personagem. */
  onOpenTimeline(): void
  /** Pôr a imagem do arquivo que ela escolheu no retrato, e tirar a imagem (D7). */
  onChoosePortrait(file: File): void
  onRemovePortrait(): void
}

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: 'Salvo',
  saving: 'Salvando…',
  failed: 'Não foi possível salvar'
}

export function CharacterPage(props: Props) {
  const { character, characters, status, focusName, onChange, onTrash, onOpen, onRelate, onUnrelate, onOpenTimeline } =
    props
  const { onChoosePortrait, onRemovePortrait } = props
  const nameRef = useRef<HTMLInputElement>(null)
  const portraitFile = useRef<HTMLInputElement>(null)
  const [picking, setPicking] = useState(false)
  const [choosingName, setChoosingName] = useState(false)
  const showToast = useToast()
  // A ficha como está agora, para o Desfazer do nome não apagar o que ela mudou depois.
  const latest = useRef(character)
  latest.current = character
  const byId = new Map(characters.map((other) => [other.id, other]))
  // Uma relação com alguém que acabou de ir para a lixeira some na hora.
  const relations = character.relations.filter((relation) => byId.has(relation.otherId))

  useEffect(() => {
    if (focusName) nameRef.current?.focus()
  }, [focusName])

  function set(changes: Partial<BookCharacter>) {
    onChange({ ...character, ...changes })
  }

  // Um nome escolhido na Guild (ajuste 43) entra no lugar do que estava, com Desfazer.
  function takeName(name: string) {
    const before = character.name
    setChoosingName(false)
    if (name === before) return
    set({ name })
    if (before.trim() === '') return
    showToast(`O nome mudou de “${before.trim()}” para “${name}”.`, {
      action: { label: 'Desfazer', onClick: () => onChange({ ...latest.current, name: before }) }
    })
  }

  return (
    <div className={styles.page}>
      <div className={styles.portrait}>
        <Avatar id={character.id} name={character.name} portrait={character.portrait} size="large" />
        {/* A imagem do retrato (D7): centralizada no círculo, guardada dentro do livro. */}
        <div className={styles.portraitActions}>
          <button type="button" className={styles.portraitButton} onClick={() => portraitFile.current?.click()}>
            {character.portrait ? 'Trocar a imagem' : 'Escolher imagem…'}
          </button>
          {character.portrait && (
            <button type="button" className={styles.portraitButton} onClick={onRemovePortrait}>
              Tirar a imagem
            </button>
          )}
          <input
            ref={portraitFile}
            type="file"
            accept={IMAGE_ACCEPT}
            hidden
            aria-label="Arquivo da imagem do retrato"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = '' // escolher o mesmo arquivo de novo também conta
              if (file) onChoosePortrait(file)
            }}
          />
        </div>
      </div>

      {choosingName && (
        <NamePicker characterId={character.id} onChoose={takeName} onClose={() => setChoosingName(false)} />
      )}

      <article className={styles.sheet} aria-label="Ficha do personagem">
        <div className={styles.top}>
          <input
            className={styles.role}
            value={character.role}
            maxLength={300}
            placeholder="Papel (ex.: Protagonista)"
            aria-label="Papel"
            onChange={(event) => set({ role: event.target.value })}
          />
          <div role="group" aria-label="Grupo" className={styles.groupToggle}>
            <button type="button" aria-pressed={character.main} onClick={() => set({ main: true })}>
              Principal
            </button>
            <button type="button" aria-pressed={!character.main} onClick={() => set({ main: false })}>
              Secundário
            </button>
          </div>
          <span className={styles.status} data-status={status} role="status">
            {STATUS_TEXT[status]}
          </span>
        </div>

        <div className={styles.heading}>
          <input
            ref={nameRef}
            className={styles.name}
            value={character.name}
            maxLength={300}
            placeholder="Nome do personagem"
            aria-label="Nome"
            onChange={(event) => set({ name: event.target.value })}
          />
          <input
            className={styles.summary}
            value={character.summary}
            maxLength={300}
            placeholder="Uma linha sobre o personagem"
            aria-label="Linha sobre o personagem"
            onChange={(event) => set({ summary: event.target.value })}
          />
          <AliasField aliases={character.aliases} onChange={(aliases) => set({ aliases })} />
          <button type="button" className={styles.guildButton} onClick={() => setChoosingName(true)}>
            Escolher um nome da Guild…
          </button>
        </div>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Informações básicas</h2>
          <InfoFields fields={character.fields} onChange={(fields) => set({ fields })} />
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Relações</h2>
          <div className={styles.relations}>
            {relations.map((relation) => {
              const other = byId.get(relation.otherId)
              if (!other) return null
              const name = characterName(other)
              return (
                <span key={relation.id} className={styles.relation}>
                  <button
                    type="button"
                    className={styles.relationLink}
                    title={`Abrir a ficha de ${name}`}
                    onClick={() => onOpen(other.id)}
                  >
                    <Avatar id={other.id} name={other.name} portrait={other.portrait} size="small" />
                    {name}
                    {relation.label && <span className={styles.relationLabel}>{relation.label}</span>}
                  </button>
                  <button
                    type="button"
                    className={styles.removeRelation}
                    aria-label={`Tirar a relação com ${name}`}
                    onClick={() => onUnrelate(relation.id)}
                  >
                    <CloseIcon size={10} />
                  </button>
                </span>
              )
            })}
            <button
              type="button"
              className={styles.addRelation}
              aria-label="Adicionar relação"
              title="Adicionar relação"
              aria-expanded={picking}
              onClick={() => setPicking(true)}
            >
              <PlusIcon size={14} />
            </button>
          </div>
          {picking && (
            <RelationPicker
              character={character}
              characters={characters}
              onCancel={() => setPicking(false)}
              onAdd={async (toId, label, backLabel) => {
                const added = await onRelate(toId, label, backLabel)
                if (added) setPicking(false)
                return added
              }}
            />
          )}
        </section>

        <Appearances
          names={[character.name, ...character.aliases]}
          action={
            <button type="button" className={styles.appearLink} onClick={onOpenTimeline}>
              Linha do tempo {character.name.trim() ? `de ${characterName(character)}` : 'do personagem'} →
            </button>
          }
        />

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Notas</h2>
          <textarea
            className={styles.notes}
            value={character.notes}
            placeholder="O que você quiser lembrar sobre este personagem."
            aria-label="Notas"
            onChange={(event) => set({ notes: event.target.value })}
          />
        </section>

        <div className={styles.footer}>
          <button type="button" className={styles.trash} onClick={onTrash}>
            Excluir personagem
          </button>
        </div>
      </article>
    </div>
  )
}
