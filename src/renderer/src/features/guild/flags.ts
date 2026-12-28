import { originKey, type GuildFlags } from '../../../../shared/guild'

// As bandeiras da Guild (ajuste 43). As dos países são as de verdade, do pacote flag-icons
// (licença MIT), na versão quadrada, que cabe num círculo sem perder as cores das pontas. Elas
// são copiadas para dentro do app: nada vem da internet. Uma origem que não é um
// país só (Árabe, uma mitologia) usa um símbolo. Os nomes dos países, em português, são os
// que o próprio navegador do app sabe (Intl).

const FILES = import.meta.glob<string>('../../../../../node_modules/flag-icons/flags/1x1/*.svg', {
  query: '?url',
  import: 'default',
  eager: true
})

// Regiões com língua e nomes próprios, que têm bandeira.
const REGIONS: Record<string, string> = {
  'gb-eng': 'Inglaterra',
  'gb-sct': 'Escócia',
  'gb-wls': 'País de Gales',
  'gb-nir': 'Irlanda do Norte',
  'es-ct': 'Catalunha',
  'es-ga': 'Galícia',
  'es-pv': 'País Basco',
  'iq-kr': 'Curdistão'
}

// Organizações e lugares sem moradores: o pacote traz, mas não são origem de nomes.
const NOT_COUNTRIES = ['aq', 'bv', 'cp', 'dg', 'eu', 'gs', 'hm', 'ic', 'io', 'pc', 'tf', 'um', 'un', 'xx']

const URLS = new Map<string, string>()
for (const [path, url] of Object.entries(FILES)) {
  const code = /([\w-]+)\.svg$/.exec(path)?.[1] ?? ''
  if (code in REGIONS || (code.length === 2 && !NOT_COUNTRIES.includes(code))) URLS.set(code, url)
}

const regionNames = new Intl.DisplayNames(['pt-BR'], { type: 'region' })

export interface FlagOption {
  code: string
  name: string
}

/** Os países, em ordem alfabética. */
export const COUNTRIES: FlagOption[] = [...URLS.keys()]
  .map((code) => ({ code, name: REGIONS[code] ?? regionNames.of(code.toUpperCase()) ?? code }))
  .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))

/** Os símbolos, para o que não é um país só. Os desenhos ficam em GuildFlag.tsx. */
export const SYMBOLS = [
  { code: 'simbolo-estrela', name: 'Estrela' },
  { code: 'simbolo-louros', name: 'Louros' },
  { code: 'simbolo-lua', name: 'Lua' },
  { code: 'simbolo-raio', name: 'Raio' },
  { code: 'simbolo-sol', name: 'Sol' },
  { code: 'simbolo-flor', name: 'Flor' },
  { code: 'simbolo-ondas', name: 'Ondas' },
  { code: 'simbolo-folha', name: 'Folha' },
  { code: 'simbolo-pena', name: 'Pena' }
] as const satisfies readonly FlagOption[]

export type SymbolCode = (typeof SYMBOLS)[number]['code']

const NO_FLAG: SymbolCode = 'simbolo-pena'

// A bandeira que o app sugere para cada jeito de dizer a origem. O nome do próprio país
// ("Japão") também serve e não precisa estar aqui.
const BY_ORIGIN: Record<string, string> = {
  af: 'africâner',
  al: 'albanesa albanês',
  am: 'armênia armênio',
  ar: 'argentina argentino',
  at: 'austríaca austríaco',
  az: 'azerbaijana azerbaijano azeri',
  ba: 'bósnia bósnio',
  bd: 'bengali',
  bg: 'búlgara búlgaro',
  br: 'brasileira brasileiro tupi|tupi-guarani|indígena brasileira',
  by: 'bielorrussa bielorrusso',
  ch: 'suíça suíço',
  cn: 'chinesa chinês mandarim',
  cz: 'tcheca tcheco checa',
  de: 'alemã alemão germânica germânico',
  dk: 'dinamarquesa dinamarquês',
  ee: 'estoniana estoniano',
  eg: 'egípcia egípcio',
  es: 'espanhola espanhol',
  'es-ct': 'catalã catalão',
  'es-ga': 'galega galego',
  'es-pv': 'basca basco',
  et: 'etíope amárica amárico',
  fi: 'finlandesa finlandês',
  fr: 'francesa francês',
  'gb-eng': 'inglesa inglês anglo-saxã|anglo-saxão',
  'gb-sct': 'escocesa escocês',
  'gb-wls': 'galesa galês',
  gb: 'britânica britânico',
  ge: 'georgiana georgiano',
  gr: 'grega grego',
  hr: 'croata',
  hu: 'húngara húngaro',
  id: 'indonésia indonésio',
  ie: 'irlandesa irlandês gaélica gaélico',
  il: 'hebraica hebraico hebreu israelense',
  in: 'indiana indiano hindi sânscrita sânscrito',
  'iq-kr': 'curda curdo',
  ir: 'persa iraniana iraniano',
  is: 'islandesa islandês',
  it: 'italiana italiano',
  jp: 'japonesa japonês',
  ke: 'queniana queniano suaíli',
  kr: 'coreana coreano',
  kz: 'cazaque',
  lt: 'lituana lituano',
  lv: 'letã letão',
  mn: 'mongol',
  mt: 'maltesa maltês',
  mx: 'mexicana mexicano',
  ng: 'nigeriana nigeriano iorubá igbo hauçá',
  nl: 'holandesa holandês neerlandesa',
  no: 'norueguesa norueguês',
  nz: 'maori',
  ph: 'filipina filipino',
  pl: 'polonesa polonês',
  pt: 'portuguesa português',
  ro: 'romena romeno',
  rs: 'sérvia sérvio',
  ru: 'russa russo',
  se: 'sueca sueco',
  si: 'eslovena esloveno',
  sk: 'eslovaca eslovaco',
  th: 'tailandesa tailandês',
  tr: 'turca turco',
  ua: 'ucraniana ucraniano',
  us: 'americana americano|norte-americana|havaiana havaiano',
  vn: 'vietnamita',
  za: 'sul-africana|zulu',
  'simbolo-estrela': 'árabe',
  'simbolo-louros': 'mitologia|latina latim romana romano',
  'simbolo-raio': 'nórdica nórdico viking',
  'simbolo-folha': 'celta céltica',
  'simbolo-lua': 'élfica élfico fantasia|inventada inventado'
}

const SUGGESTED = new Map<string, string>()
for (const { code, name } of COUNTRIES) SUGGESTED.set(originKey(name), code)
for (const [code, words] of Object.entries(BY_ORIGIN)) {
  // "|" separa as que têm espaço ou hífen das outras.
  for (const part of words.split('|')) {
    SUGGESTED.set(originKey(part), code)
    for (const word of part.split(' ')) if (!SUGGESTED.has(originKey(word))) SUGGESTED.set(originKey(word), code)
  }
}

/** A bandeira de uma origem: a que ela escolheu, ou a sugerida, ou a pena. */
export function flagOf(origin: string, chosen: GuildFlags): string {
  const key = originKey(origin)
  const flag = chosen[key] ?? SUGGESTED.get(key)
  if (flag) return flag
  // "Mitologia grega" não é a Grécia de hoje: fica com os louros. A nórdica, com o raio.
  if (key.startsWith('mitologia')) return /nordic|viking/.test(key) ? 'simbolo-raio' : 'simbolo-louros'
  return NO_FLAG
}

/** O arquivo da bandeira de um país, ou null (é um símbolo). */
export function flagUrl(code: string): string | null {
  return URLS.get(code) ?? null
}

const NAMES = new Map<string, string>([...COUNTRIES, ...SYMBOLS].map(({ code, name }) => [code, name]))

export function flagName(code: string): string {
  return NAMES.get(code) ?? 'Pena'
}

/** Origens para sugerir enquanto ela escreve, além das que já estão na Guild. */
export const COMMON_ORIGINS = [
  'Alemã', 'Árabe', 'Brasileira', 'Celta', 'Chinesa', 'Coreana', 'Escocesa', 'Eslava', 'Espanhola', 'Francesa',
  'Grega', 'Hebraica', 'Indiana', 'Inglesa', 'Irlandesa', 'Italiana', 'Japonesa', 'Latina', 'Mitologia grega',
  'Mitologia nórdica', 'Persa', 'Portuguesa', 'Russa', 'Sueca', 'Turca'
]
