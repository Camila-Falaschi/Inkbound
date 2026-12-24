# Inkbound

Aplicativo pessoal e offline para escrever e planejar livros, em português e inglês.

## Princípios

- **Tudo fica neste computador.** Sem nuvem, login, telemetria, analytics ou serviços de IA.
- **O app bloqueia acesso à internet** por código: ver `src/main/network-policy.ts` e seus testes.
  Um link clicado numa inspiração abre no navegador, fora do app (só http e https: `src/shared/links.ts`).
- **Os livros ficam fora deste repositório.** O código vai para o GitHub; os livros, nunca.

## Requisitos

- Windows
- Node.js 24 ou mais novo

## Comandos

| Comando | O que faz |
|---|---|
| `npm install` | instala as dependências (o Electron baixa o próprio executável no primeiro uso) |
| `npm run dev` | abre o app em modo de desenvolvimento, com atualização automática ao salvar o código |
| `npm test` | roda os testes |
| `npm run typecheck` | verifica os tipos do TypeScript |
| `npm run package` | gera o programa pronto em `dist/win-unpacked/Inkbound.exe` |

## Estrutura do código

```
src/
├─ main/       processo principal (Node.js): banco, arquivos, segurança — o "backend"
├─ preload/    ponte entre o main e as telas; expõe window.inkbound
├─ shared/     tipos usados pelos dois lados (contrato da API)
└─ renderer/   telas em React — o "frontend"
```

O main e as telas conversam por IPC (mensagens dentro do próprio programa, sem rede).
As telas não têm acesso ao Node nem ao disco; tudo passa pela API em `src/shared/api.ts`.

## Onde ficam os dados (planejado)

```
D:\Inkbound\
  App\            programa pronto
  Livros\         biblioteca: uma subpasta por livro
  Livros-teste\   usada só em modo de desenvolvimento
```

Backups: pasta escolhida no HD externo, uma subpasta com data por backup.
