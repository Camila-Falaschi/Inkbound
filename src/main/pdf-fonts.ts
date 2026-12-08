import bold from './fonts/Literata-Bold.ttf?asset'
import boldItalic from './fonts/Literata-BoldItalic.ttf?asset'
import italic from './fonts/Literata-Italic.ttf?asset'
import regular from './fonts/Literata-Regular.ttf?asset'
import type { PdfFonts } from './services/pdf-export'

// A fonte embutida nos PDFs da cópia legível: Literata 3.103 (licença OFL, em
// fonts/OFL.txt), baixada do repositório oficial (github.com/googlefonts/literata).
// O "?asset" faz o electron-vite copiar cada arquivo para dentro do app e devolver o
// caminho certo, no app dev e no empacotado. Os testes não passam por aqui: eles
// apontam direto para src/main/fonts.
export const PDF_FONTS: PdfFonts = { regular, italic, bold, boldItalic }
