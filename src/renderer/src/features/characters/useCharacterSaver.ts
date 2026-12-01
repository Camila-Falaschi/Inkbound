import type { BookCharacter, CharacterInput } from '../../../../shared/characters'
import { useDraftSaver } from '../../lib/useDraftSaver'

// O salvamento automático da ficha de um personagem (ver lib/useDraftSaver.ts: espera
// uma pausa curta, salva um de cada vez, tenta de novo se falhar, salva ao sair).

export type { SaveStatus } from '../../lib/useDraftSaver'

export function useCharacterSaver(folderName: string) {
  return useDraftSaver<BookCharacter>(
    (draft) => window.inkbound.saveCharacter(folderName, draft.id, toInput(draft)),
    'Não foi possível salvar o personagem.'
  )
}

function toInput(character: BookCharacter): CharacterInput {
  const { name, role, summary, aliases, main, fields, notes } = character
  return { name, role, summary, aliases, main, fields, notes }
}
