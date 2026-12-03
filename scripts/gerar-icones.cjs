// Gera os ícones do app a partir do desenho em build/icon.svg.
// Rodar com: npm run icones
//
// Usa o próprio Electron: uma janela invisível desenha o SVG num canvas
// do tamanho pedido e devolve a imagem pronta. Salva:
//   build/icon.png  — 1024 px, usado pela janela e pelo empacotador
//   build/icon.ico  — vários tamanhos num arquivo só, usado pelo Windows

const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const PASTA = path.join(__dirname, '..', 'build')
const SVG = path.join(PASTA, 'icon.svg')
// Versão simplificada, para os tamanhos em que os detalhes viram borrão.
const SVG_PEQUENO = path.join(PASTA, 'icon-small.svg')
const LIMITE_PEQUENO = 32 // até este tamanho, usa a versão simplificada
const GRANDE = 1024
// Tamanhos que o Windows usa (barra de tarefas, atalhos, explorador...)
const TAMANHOS_ICO = [16, 24, 32, 48, 64, 128, 256]

// Abre uma janela invisível e vazia, onde os desenhos vão ser feitos.
async function abrirJanela() {
  const janela = new BrowserWindow({ show: false })
  await janela.loadURL('about:blank')
  return janela
}

// Desenha o SVG num canvas de `tamanho` x `tamanho` pixels e devolve o PNG.
// O canvas começa transparente, então os cantos arredondados ficam vazados.
async function desenharSvg(janela, tamanho) {
  const arquivo = tamanho <= LIMITE_PEQUENO ? SVG_PEQUENO : SVG
  const svg = fs.readFileSync(arquivo).toString('base64')
  const dataUrl = await janela.webContents.executeJavaScript(`(async () => {
    const img = new Image()
    img.src = 'data:image/svg+xml;base64,${svg}'
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = ${tamanho}
    canvas.getContext('2d').drawImage(img, 0, 0, ${tamanho}, ${tamanho})
    return canvas.toDataURL('image/png')
  })()`)
  return Buffer.from(dataUrl.split(',')[1], 'base64')
}

// Junta várias imagens PNG num arquivo .ico.
// Formato: um cabeçalho de 6 bytes, uma ficha de 16 bytes por tamanho
// (dizendo onde aquele PNG começa) e depois os PNGs em sequência.
function montarIco(pngs) {
  const cabecalho = Buffer.alloc(6)
  cabecalho.writeUInt16LE(0, 0) // reservado
  cabecalho.writeUInt16LE(1, 2) // tipo 1 = ícone
  cabecalho.writeUInt16LE(pngs.length, 4)

  const fichas = []
  let posicao = 6 + 16 * pngs.length
  for (const { tamanho, dados } of pngs) {
    const ficha = Buffer.alloc(16)
    ficha.writeUInt8(tamanho >= 256 ? 0 : tamanho, 0) // largura (0 quer dizer 256)
    ficha.writeUInt8(tamanho >= 256 ? 0 : tamanho, 1) // altura
    ficha.writeUInt8(0, 2) // paleta de cores: não usa
    ficha.writeUInt8(0, 3) // reservado
    ficha.writeUInt16LE(1, 4) // planos
    ficha.writeUInt16LE(32, 6) // 32 bits por pixel (com transparência)
    ficha.writeUInt32LE(dados.length, 8)
    ficha.writeUInt32LE(posicao, 12)
    fichas.push(ficha)
    posicao += dados.length
  }
  return Buffer.concat([cabecalho, ...fichas, ...pngs.map((p) => p.dados)])
}

async function principal() {
  const janela = await abrirJanela()
  fs.writeFileSync(path.join(PASTA, 'icon.png'), await desenharSvg(janela, GRANDE))

  // Cada tamanho é desenhado direto do SVG, para sair nítido.
  const pngs = []
  for (const tamanho of TAMANHOS_ICO) {
    pngs.push({ tamanho, dados: await desenharSvg(janela, tamanho) })
  }
  janela.destroy()
  fs.writeFileSync(path.join(PASTA, 'icon.ico'), montarIco(pngs))

  // Opcional: salva cada tamanho solto numa pasta, só para conferir.
  const previa = process.env.PASTA_PREVIA
  if (previa) {
    fs.mkdirSync(previa, { recursive: true })
    for (const { tamanho, dados } of pngs) {
      fs.writeFileSync(path.join(previa, `icon-${tamanho}.png`), dados)
    }
  }

  console.log('Ícones gerados em build/: icon.png e icon.ico')
}

app.disableHardwareAcceleration()
app
  .whenReady()
  .then(principal)
  .then(() => app.quit())
  .catch((erro) => {
    console.error(erro)
    app.exit(1)
  })
