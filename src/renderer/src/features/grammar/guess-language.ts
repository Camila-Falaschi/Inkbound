import type { Language } from '../../../../shared/book'

// Em que idioma está uma ideia ou um fragmento (ajuste 25). Um livro sabe os idiomas dele;
// uma quest ou um fragmento, não: ela anota ora em português, ora em inglês, ora em
// italiano. O palpite vem das palavras pequenas (artigos, preposições, pronomes), que
// aparecem em quase toda frase, e de letras que só um dos idiomas usa. Se errar, dá para
// escolher o idioma ali mesmo, ao lado da contagem de sugestões.

const COMMON: Record<Language, string> = {
  'pt-BR': `a o as os um uma uns umas de do da dos das em no na nos nas num numa por pelo pela para pra com sem
    e é ou mas que quem não sim se eu tu você vocês ele ela eles elas nós me te lhe meu minha seu sua dele dela
    isso isto esse essa este esta aquele aquela já muito mais menos também até quando onde como foi era ser são
    está estava tem tinha ter há só nem ao aos à às porque então depois antes sobre entre ainda nunca sempre tudo
    todo toda nada alguém ninguém cada`,
  'en-US': `a an the of to in on at by for with from into without and or but not no nor so if than then that this
    these those i you he she it we they me him her us them my your his its our their is are was were be been
    being am do does did don't has have had will would can could should there here who whom what when where why
    how which as all one some any every never always only just about over under after before while until because
    never too very`,
  'it-IT': `il lo la gli le i un uno una di del dello della dei degli delle a al allo alla ai agli alle da dal
    dalla in nel nello nella nei nelle su sul sulla con per tra fra e ed è o ma che chi non sì se io tu lui lei
    noi voi loro mi ti ci vi si mio mia tuo tua suo sua questo questa quello quella sono sei era erano ho hai ha
    hanno aveva più meno molto anche come quando dove perché poi prima dopo ancora mai sempre tutto tutti
    nulla niente ogni qualcuno nessuno`
}

const LANGUAGES = Object.keys(COMMON) as Language[]

// Cada palavra vale mais quanto menos idiomas a usam ("the" só um; "a" os três).
const WEIGHTS = new Map<string, Partial<Record<Language, number>>>()
for (const language of LANGUAGES) {
  for (const word of new Set(COMMON[language].split(/\s+/))) {
    WEIGHTS.set(word, { ...WEIGHTS.get(word), [language]: 1 })
  }
}
for (const owners of WEIGHTS.values()) {
  const count = Object.keys(owners).length
  for (const language of Object.keys(owners) as Language[]) owners[language] = 1 / (count * count)
}

/** Letras e finais que só aparecem (ou quase) num dos idiomas. */
const SIGNS: [Language, RegExp][] = [
  ['pt-BR', /[ãõçâêô]|nh|lh|ções$/],
  ['en-US', /['’](?:s|t|re|ll|ve|d|m)$|^\p{L}+ing$|th|wh|ck|sh/u],
  ['it-IT', /[ìòù]|zz|cch|gli|zion[ei]$|^(?:l|un|dell|nell|all|dall|sull|c)['’]\p{L}/u]
]

/** O idioma mais provável do texto. Sem pistas (vazio, uma palavra solta), "fallback". */
export function guessLanguage(text: string, fallback: Language = 'pt-BR'): Language {
  const score: Record<Language, number> = { 'pt-BR': 0, 'en-US': 0, 'it-IT': 0 }
  for (const word of text.toLowerCase().match(/[\p{L}]+(?:['’]\p{L}+)*/gu) ?? []) {
    const owners = WEIGHTS.get(word.replace('’', "'"))
    if (owners) for (const language of LANGUAGES) score[language] += owners[language] ?? 0
    for (const [language, sign] of SIGNS) if (sign.test(word)) score[language] += 0.6
  }
  const best = LANGUAGES.reduce((winner, language) => (score[language] > score[winner] ? language : winner), fallback)
  return best
}
