import type { Editor } from '@tiptap/react'
import { useEffect } from 'react'
import { useNavigation } from '../../navigation/NavigationProvider'

// "Continuar" do Início (V6): abre a cena com o cursor no fim do texto, pronto para
// continuar de onde parou. Depois o pedido sai da rota: voltar a esta tela pelo
// histórico (ou trocar de idioma) não mexe no cursor de novo.
export function useWriteAtEnd(editor: Editor) {
  const { route, replace } = useNavigation()
  const manuscript = route.name === 'book' && route.view === 'manuscript' ? route : null
  const writeAtEnd = manuscript?.writeAtEnd === true

  useEffect(() => {
    if (!writeAtEnd || !manuscript) return
    editor.commands.focus('end') // também rola a folha até o cursor
    replace({ name: 'book', folderName: manuscript.folderName, view: 'manuscript', sceneId: manuscript.sceneId })
    // Só quando o pedido chega: "replace" e a rota mudam a cada passo do histórico.
  }, [writeAtEnd, editor])
}
