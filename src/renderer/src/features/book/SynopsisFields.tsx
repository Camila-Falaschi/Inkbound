import { useRef } from 'react'
import { LANGUAGES, type Language, type Synopsis } from '../../../../shared/book'
import { LANGUAGE_NAMES } from '../../lib/format'
import { GrammarFieldBar, GrammarFieldBox, useFieldGrammar } from '../grammar/useFieldGrammar'
import form from './BookForm.module.css'
import styles from './SynopsisFields.module.css'

// A sinopse do livro (ajuste 26), em Editar informações: um campo por idioma marcado no
// formulário. Como o resto dele, só muda no livro ao Salvar. Desmarcar um idioma esconde o
// campo dele, sem apagar o que já estava escrito.
//
// Cada campo tem o corretor (ajuste 25), no idioma dele e com o dicionário do livro: os
// nomes dos personagens e dos lugares nunca são marcados.

interface SynopsisFieldsProps {
  /** A pasta do livro, para o corretor usar o dicionário dele. */
  folderName: string
  /** Os idiomas marcados no formulário. */
  languages: Language[]
  value: Synopsis
  onChange(next: Synopsis): void
}

export function SynopsisFields({ folderName, languages, value, onChange }: SynopsisFieldsProps) {
  // Sempre na mesma ordem (PT, EN, IT), não na ordem em que ela marcou.
  const shown = LANGUAGES.filter((language) => languages.includes(language))
  return shown.map((language) => (
    <SynopsisField
      key={language}
      folderName={folderName}
      language={language}
      label={shown.length > 1 ? `Sinopse · ${LANGUAGE_NAMES[language]}` : 'Sinopse'}
      text={value[language] ?? ''}
      onChange={(text) => onChange({ ...value, [language]: text })}
    />
  ))
}

interface SynopsisFieldProps {
  folderName: string
  language: Language
  label: string
  text: string
  onChange(text: string): void
}

function SynopsisField({ folderName, language, label, text, onChange }: SynopsisFieldProps) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const grammar = useFieldGrammar({ field: ref, text, scope: folderName, language })
  const id = `bf-synopsis-${language}`
  return (
    <div className={form.field}>
      <label htmlFor={id} className={form.label}>
        {label} <span className={styles.optional}>(opcional)</span>
      </label>
      <GrammarFieldBox grammar={grammar}>
        <textarea
          id={id}
          ref={ref}
          lang={language}
          className={styles.text}
          value={text}
          placeholder="Do que trata a história…"
          onChange={(event) => onChange(event.target.value)}
        />
      </GrammarFieldBox>
      <GrammarFieldBar grammar={grammar} />
    </div>
  )
}
