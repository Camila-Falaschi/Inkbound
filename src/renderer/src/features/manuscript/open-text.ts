// Os textos abertos nos editores, para quem precisa salvá-los de fora dos editores:
// - antes de excluir um item (a conta de palavras precisa incluir o que acabou de ser digitado);
// - antes de fechar a janela.
// Normalmente há um editor aberto; no modo lado a lado, dois (um por idioma).
// Cada editor se registra aqui ao aparecer e sai ao fechar.
//
// Aqui também ficam os salvamentos em andamento, para quem vai ler um texto do
// disco esperar por eles antes (ver afterPendingSaves), e o texto do manuscrito
// aberto, para o Brainstorm ao lado trazer trechos para ele (ver insertIntoManuscript).

import type { SliceJSON } from '../brainstorm/selection'

/** Salva o texto, se houver mudanças. Devolve false se não foi possível salvar. */
type Saver = () => Promise<boolean>

const savers = new Set<Saver>()

/** O editor registra a função que salva o texto dele. Devolve a função que desfaz o registro. */
export function registerOpenText(save: Saver): () => void {
  savers.add(save)
  return () => {
    savers.delete(save)
  }
}

/**
 * Salva todos os textos abertos, ao mesmo tempo. Devolve false se algum não pôde
 * ser salvo. Sem editor aberto, não há o que salvar: true.
 */
export async function saveOpenText(): Promise<boolean> {
  const results = await Promise.all([...savers].map((save) => save()))
  return results.every(Boolean)
}

// ---------------------------------------------------------------------------
// Salvamentos em andamento
// ---------------------------------------------------------------------------
//
// Ao sair de um texto com mudanças (trocar de tela, ligar o lado a lado...), o
// editor que sai começa a salvar, mas a tela nova pede o texto ao disco antes de
// esse salvamento chegar lá. Sem esperar, ela mostraria o texto de antes; e, se a
// pessoa escrevesse por cima, o salvamento seguinte apagaria o que faltou.
// Por isso, toda leitura de texto espera os salvamentos que já começaram.

const savesInFlight = new Set<Promise<unknown>>()

/** Guarda um salvamento em andamento, até ele terminar (dando certo ou não). */
export function trackSave(saving: Promise<unknown>): void {
  savesInFlight.add(saving)
  const done = () => {
    savesInFlight.delete(saving)
  }
  saving.then(done, done)
}

/**
 * Espera terminarem os salvamentos que já começaram. Nunca falha: um salvamento
 * que não deu certo já avisou a pessoa, e a leitura segue com o que está no disco.
 * Os que começarem depois não contam (a leitura não fica esperando para sempre
 * enquanto a pessoa escreve em outra coluna).
 */
export async function afterPendingSaves(): Promise<void> {
  await Promise.allSettled([...savesInFlight])
}

// ---------------------------------------------------------------------------
// O manuscrito aberto, para "Trazer para o manuscrito"
// ---------------------------------------------------------------------------
//
// O painel do Brainstorm fica fora da folha do manuscrito (ver ManuscriptScreen),
// então não enxerga o editor dela. A folha registra aqui como pôr um trecho no texto.
// Só existe uma folha assim por vez (o painel não aparece no lado a lado).

/**
 * Põe um trecho no texto aberto do manuscrito. Devolve a função que desfaz (tira
 * o trecho); ela devolve false se não deu para desfazer (o texto mudou depois).
 */
type Inserter = (slice: SliceJSON) => UndoInsert

/** Desfaz um "Trazer para o manuscrito". false = não deu (o texto mudou depois, ou a página fechou). */
export type UndoInsert = () => boolean

let manuscriptInserter: { insert: Inserter } | null = null

/** A folha do manuscrito registra como pôr um trecho no texto dela. Devolve a função que desfaz o registro. */
export function registerManuscriptInserter(insert: Inserter): () => void {
  const entry = { insert }
  manuscriptInserter = entry
  return () => {
    // A folha que sai não apaga o registro da folha que acabou de entrar.
    if (manuscriptInserter === entry) manuscriptInserter = null
  }
}

/**
 * Põe o trecho no manuscrito aberto e devolve a função que desfaz. null se
 * nenhum texto do manuscrito estiver aberto.
 */
export function insertIntoManuscript(slice: SliceJSON): UndoInsert | null {
  if (!manuscriptInserter) return null
  return manuscriptInserter.insert(slice)
}
