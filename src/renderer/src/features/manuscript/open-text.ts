// Os textos abertos nos editores, para quem precisa salvá-los de fora dos editores:
// - antes de excluir um item (a conta de palavras precisa incluir o que acabou de ser digitado);
// - antes de fechar a janela.
// Normalmente há um editor aberto; no modo lado a lado, dois (um por idioma).
// Cada editor se registra aqui ao aparecer e sai ao fechar.
//
// Aqui também ficam os salvamentos em andamento, para quem vai ler um texto do
// disco esperar por eles antes (ver afterPendingSaves), e o texto aberto (do
// manuscrito ou de um conto), para receber trechos de fora dele (ver insertIntoOpenText).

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
// O texto aberto, para receber trechos de fora ("Trazer para o manuscrito", "Inserir")
// ---------------------------------------------------------------------------
//
// O painel do Brainstorm e a gaveta do Commonplace ficam fora do editor (ver
// ManuscriptScreen e StoryScreen), então não enxergam o editor. O editor aberto (a
// folha do manuscrito ou o conto de uma seed) registra aqui como pôr um trecho no
// texto dele (ver useInsertTarget). Só existe um assim por vez (no lado a lado, nenhum).

/**
 * Põe um trecho no texto aberto. Devolve a função que desfaz (tira o trecho); ela
 * devolve false se não deu para desfazer (o texto mudou depois).
 */
type Inserter = (slice: SliceJSON) => UndoInsert

/** Desfaz um trecho posto no texto. false = não deu (o texto mudou depois, ou a página fechou). */
export type UndoInsert = () => boolean

let textInserter: { insert: Inserter } | null = null

/** O editor aberto registra como pôr um trecho no texto dele. Devolve a função que desfaz o registro. */
export function registerTextInserter(insert: Inserter): () => void {
  const entry = { insert }
  textInserter = entry
  return () => {
    // O editor que sai não apaga o registro do editor que acabou de entrar.
    if (textInserter === entry) textInserter = null
  }
}

/** Põe o trecho no texto aberto e devolve a função que desfaz. null se nenhum texto estiver aberto. */
export function insertIntoOpenText(slice: SliceJSON): UndoInsert | null {
  if (!textInserter) return null
  return textInserter.insert(slice)
}
