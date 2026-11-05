import type { StructureNode } from '../../../../shared/manuscript'
import { findPath } from '../../lib/structure'

// Funções puras da marca "usado no Cap. N" do Brainstorm (testes em reused.test.ts).
// A marca em si (e as etiquetas na tela) ficam em reused-mark.ts.

/**
 * O texto da etiqueta de um trecho trazido para a cena "sceneId". O número do
 * capítulo vem da estrutura atual: reordenar os capítulos muda a etiqueta junto.
 * Uma cena que não está na estrutura foi para a lixeira (se voltar, o número volta).
 */
export function reusedBadgeText(nodes: StructureNode[], sceneId: string): string {
  const chapter = findPath(nodes, sceneId)?.find((node) => node.kind === 'chapter')
  return chapter ? `usado no Cap. ${chapter.number}` : 'usado (capítulo na lixeira)'
}

/** Um pedaço de texto do documento, na ordem: onde começa e termina, e a cena da marca (null = sem marca). */
export interface MarkedPiece {
  from: number
  to: number
  sceneId: string | null
}

/** Um trecho marcado: do começo do primeiro pedaço ao fim do último. */
export interface ReusedRun {
  from: number
  to: number
  sceneId: string
}

/**
 * Junta os pedaços marcados em trechos. Pedaços seguidos com a mesma cena viram um
 * trecho só, mesmo passando de um parágrafo para outro (assim um trecho de dois
 * parágrafos tem uma etiqueta só, no fim). Um pedaço sem marca, ou com outra
 * cena, separa os trechos.
 */
export function reusedRuns(pieces: MarkedPiece[]): ReusedRun[] {
  const runs: ReusedRun[] = []
  let current: ReusedRun | null = null
  for (const piece of pieces) {
    if (piece.sceneId === null) {
      current = null
    } else if (current && current.sceneId === piece.sceneId) {
      current.to = piece.to
    } else {
      current = { from: piece.from, to: piece.to, sceneId: piece.sceneId }
      runs.push(current)
    }
  }
  return runs
}
