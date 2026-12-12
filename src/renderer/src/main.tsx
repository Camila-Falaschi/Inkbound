import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { installEmDashInFields } from './lib/em-dash'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'

// "--" vira travessão em todos os campos simples (os editores de texto têm a sua
// própria troca): um ouvinte só, para a página toda, ligado uma vez.
installEmDashInFields(document)

const container = document.getElementById('root')
if (!container) throw new Error('Elemento #root não encontrado no index.html')

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>
)
