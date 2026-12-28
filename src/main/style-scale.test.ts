import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// Ajuste 44: tamanhos de letra e cantos vêm da escala do tokens.css. Este teste acha um
// número solto num estilo novo. Fica aqui, e não junto das telas, porque lê os arquivos do
// projeto (as telas não têm acesso ao disco). As exceções são desenho, não texto da interface.
const DRAWINGS = [
  'GuildHeader.module.css: font-size: 74px', // o título do cabeçalho desenhado
  'Avatar.module.css: font-size: 64px', // a letra no lugar do retrato
  'HomeScreen.module.css: font-size: 30px', // o lacre de cera
  'Rail.module.css: font-size: 30px', // o monograma
  'SeedNotebook.module.css: font-size: 9px', // o carimbo
  'SeedsScreen.module.css: border-radius: 18px' // a moldura do quadro
]

it('os estilos usam a escala de letras e de cantos', () => {
  const root = join(import.meta.dirname, '../renderer/src')
  const loose: string[] = []
  for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (!file.endsWith('.css')) continue
    const name = file.split(/[\\/]/).at(-1)!
    for (const [, property, size] of readFileSync(join(root, file), 'utf8').matchAll(
      /^\s*(font-size|border(?:-[a-z]+)*-radius): *([\d.]+)px *(?:!important)?;/gm
    )) {
      // Até 2 px é acabamento de linha ou de marca, não um canto.
      if (property !== 'font-size' && Number(size) <= 2) continue
      loose.push(`${name}: ${property}: ${size}px`)
    }
  }
  expect(loose.sort()).toEqual(DRAWINGS.sort())
})
