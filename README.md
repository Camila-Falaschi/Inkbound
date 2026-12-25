# Inkbound

**Português** · [English](README.en.md)

Um aplicativo de computador para escrever e planejar livros, que não se conecta à internet.

![Tela de início do Inkbound: a semana de escrita em estrelas, o livro em andamento e a estante](docs/telas/inicio.webp)

Eu crio histórias desde pequena. Quando decidi escrever de verdade, a inteligência artificial já estava em muitas ferramentas de escrita, e eu queria ter controle sobre as minhas criações. Então fiz o meu próprio aplicativo: sem conta, sem nuvem, sem telemetria e sem IA.

> Projeto pessoal, para Windows, em uso e em desenvolvimento. Ainda não há uma versão para baixar.

## O que ele faz

- **Manuscrito** com partes, capítulos e cenas, salvamento automático, comentários presos ao trecho e histórico de versões com comparação.
- **Mais de um idioma no mesmo livro** (português, inglês e italiano), com duas versões lado a lado, parágrafo com parágrafo.
- **Personagens, lugares e linha do tempo** ligados aos capítulos. O app encontra o nome no texto e mostra onde cada personagem aparece.
- **Stories Board**, um quadro para as ideias que ainda não são livros, cada uma com a música ou a cena que a inspirou.
- **Corretor gramatical local**, com a LanguageTool rodando no próprio computador (instalada à parte).
- **Backup verificado** em um HD externo, com cópias em texto e PDF que abrem sem o Inkbound.

| Manuscrito | Duas línguas, lado a lado |
|---|---|
| ![Manuscrito com trechos comentados](docs/telas/manuscrito.webp) | ![O mesmo capítulo em português e em inglês](docs/telas/lado.webp) |
| **Personagens** | **Linha do tempo** |
| ![Ficha de uma personagem com relações e capítulos](docs/telas/personagens.webp) | ![Acontecimentos antes e depois do começo da história](docs/telas/tempo.webp) |
| **Stories Board** | **Tema escuro** |
| ![Quadro azul com ideias pregadas](docs/telas/quests.webp) | ![Tela de início no tema escuro](docs/telas/inicio-noite.webp) |

As telas mostram um livro de exemplo.

## Decisões técnicas

**A privacidade é garantida por código, não por promessa.** Toda requisição das telas passa por uma regra que só aceita arquivos do próprio app; o resto é bloqueado. A regra é uma função pura, testada sem o Electron. Links que a pessoa guarda abrem no navegador, fora do app.
→ [`network-policy.ts`](src/main/network-policy.ts), [`security.ts`](src/main/security.ts)

**A tela não toca no disco.** O React roda isolado (`sandbox`, `contextIsolation`, sem Node) e conversa com o processo principal por uma API tipada.
→ [`shared/api.ts`](src/shared/api.ts), [`preload/index.ts`](src/preload/index.ts)

**Cada livro é um banco SQLite na própria pasta.** Mover ou copiar um livro é mover uma pasta. As mudanças de formato são migrações numeradas.
→ [`migrate.ts`](src/main/storage/migrate.ts), [`migrations/`](src/main/storage/migrations)

**Um backup só vale se abrir.** Os livros são copiados com `VACUUM INTO`, e cada cópia é reaberta e verificada. Um livro danificado é copiado como está, com um aviso, para dar chance de recuperação.
→ [`backup-service.ts`](src/main/services/backup-service.ts)

**O desenvolvimento nunca encosta nos livros de verdade.** A versão em desenvolvimento usa sempre uma biblioteca de teste separada.
→ [`library-location.ts`](src/main/library-location.ts)

## Tecnologias

Electron, React, TypeScript, SQLite (o que já vem no Node), TipTap, PDFKit, Vite e Vitest.

## Rodar o código

Precisa de Windows e Node.js 24 ou mais novo.

| Comando | O que faz |
|---|---|
| `npm install` | instala as dependências |
| `npm run dev` | abre o app em modo de desenvolvimento |
| `npm test` | roda os testes |
| `npm run typecheck` | verifica os tipos |
| `npm run package` | gera o programa em `dist/win-unpacked/Inkbound.exe` |

A biblioteca fica em `D:\Inkbound`, ou na pasta do usuário quando não há um disco `D:`. Os livros nunca entram neste repositório.

## Estrutura

```
src/
├─ main/       processo principal: banco, arquivos, backup e segurança
├─ preload/    a ponte entre o processo principal e as telas
├─ shared/     tipos e regras usados pelos dois lados
└─ renderer/   as telas, em React
```

O caminho até aqui, etapa por etapa, está no [ROADMAP](ROADMAP.md).

---

Feito por Camila Falaschi.
