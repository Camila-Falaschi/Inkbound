// Todas as telas do app, como um tipo do TypeScript.
// Cada tela é um objeto com "name"; telas que precisam de dados extras
// (ex.: qual livro está aberto) ganham outros campos quando existirem.
// Se uma tela nova for criada e esquecida em algum switch, o TypeScript avisa.
export type Route = { name: 'library' } | { name: 'new-book' }

export function sameRoute(a: Route, b: Route): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}
