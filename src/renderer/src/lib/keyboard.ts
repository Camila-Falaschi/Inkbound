// Teclas comuns aos formulários do app.

/**
 * Enter salva; com Shift, o navegador quebra a linha como sempre.
 * isComposing: o Enter que confirma um caractere composto não salva.
 */
export function isSaveKey(event: React.KeyboardEvent): boolean {
  return event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing
}

/** Ctrl+Enter salva, nos campos de texto comprido: lá o Enter sozinho só quebra a linha. */
export function isCtrlSaveKey(event: React.KeyboardEvent): boolean {
  return isSaveKey(event) && event.ctrlKey
}
