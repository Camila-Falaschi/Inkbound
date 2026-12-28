import { useState } from 'react'
import { PENNANT_COLORS, type PennantColor } from '../../../../shared/guild'
import { searchKey } from '../../../../shared/search'
import { COUNTRIES, SYMBOLS, type FlagOption } from './flags'
import { GuildDialog } from './GuildDialog'
import { GuildFlag } from './GuildFlag'
import styles from './FlagPicker.module.css'

// Trocar a flâmula de uma folha (ajuste 43): a cor do pano e, se a folha é de uma origem, a
// bandeira: os símbolos, para o que não é um país só, e todos os países, com busca. Escolher a
// cor já muda a tela e mantém a janela aberta, para ela provar as outras.

const COLOR_NAMES: Record<PennantColor, string> = {
  marfim: 'Marfim',
  vinho: 'Vinho',
  ameixa: 'Ameixa',
  petroleo: 'Petróleo',
  'azul-noite': 'Azul-noite'
}

interface FlagPickerProps {
  /** "" = a folha "Sem origem", que só troca a cor. */
  origin: string
  current: string
  color: PennantColor
  /** Todas as folhas já têm esta cor. */
  sameEverywhere: boolean
  onChoose(code: string): void
  onColor(color: PennantColor): void
  onColorEverywhere(): void
  onClose(): void
}

export function FlagPicker(props: FlagPickerProps) {
  const { origin, current, color, sameEverywhere, onChoose, onColor, onColorEverywhere, onClose } = props
  const [search, setSearch] = useState('')
  const wanted = searchKey(search.trim())
  const fits = (option: FlagOption) => searchKey(option.name).includes(wanted)
  const symbols = SYMBOLS.filter(fits)
  const countries = COUNTRIES.filter(fits)

  const grid = (options: readonly FlagOption[]) => (
    <div className={styles.grid}>
      {options.map(({ code, name }) => (
        <button key={code} type="button" className={styles.option} aria-pressed={code === current} onClick={() => onChoose(code)}>
          <GuildFlag code={code} width={56} />
          {name}
        </button>
      ))}
    </div>
  )

  return (
    <GuildDialog label={`Flâmula de ${origin || 'Sem origem'}`} onClose={onClose}>
      <h2 className={styles.title}>{origin || 'Sem origem'}</h2>
      <div className={styles.colorHead}>
        <h3 className={styles.label}>Cor da flâmula</h3>
        <button type="button" className={styles.everywhere} disabled={sameEverywhere} onClick={onColorEverywhere}>
          {sameEverywhere ? 'Todas as folhas têm esta cor' : 'Usar esta cor em todas as folhas'}
        </button>
      </div>
      <div className={styles.colors} role="group" aria-label="Cor da flâmula">
        {PENNANT_COLORS.map((item) => (
          <button key={item} type="button" className={styles.option} aria-pressed={item === color} onClick={() => onColor(item)}>
            <GuildFlag code={current} width={56} frame="pennant" color={item} />
            {COLOR_NAMES[item]}
          </button>
        ))}
      </div>
      {origin !== '' && (
        <>
          <h3 className={styles.label}>Bandeira</h3>
          <input
            type="search"
            className={styles.search}
            value={search}
            placeholder="Procurar um país"
            aria-label="Procurar uma bandeira"
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className={styles.options}>
            {symbols.length > 0 && <h3 className={styles.label}>Símbolos, para o que não é um país só</h3>}
            {grid(symbols)}
            {countries.length > 0 && <h3 className={styles.label}>Países</h3>}
            {grid(countries)}
            {symbols.length + countries.length === 0 && <p>Nenhuma bandeira com “{search.trim()}”.</p>}
          </div>
        </>
      )}
    </GuildDialog>
  )
}
