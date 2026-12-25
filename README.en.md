# Inkbound

[Português](README.md) · **English**

A desktop app for writing and planning books that doesn't connect to the internet.

![Inkbound home screen: the writing week drawn in stars, the current book and the shelf](docs/telas/inicio.webp)

I have been making up stories since I was little. By the time I decided to write in earnest, artificial intelligence was already in many writing tools, and I wanted control over what I create. So I made my own app: no account, no cloud, no telemetry and no AI.

> A personal project for Windows, in use and in development. There is no version to download yet. The interface, the code comments and the roadmap are in Portuguese.

## What it does

- **Manuscript** with parts, chapters and scenes, autosave, comments pinned to a passage, and version history with comparison.
- **More than one language in the same book** (Portuguese, English and Italian), with two versions side by side, paragraph by paragraph.
- **Characters, places and a timeline** linked to chapters. The app finds the name in the text and shows where each character appears.
- **Stories Board**, a board for ideas that aren't books yet, each with the song or scene that inspired it.
- **Local grammar checker**, with LanguageTool running on the same computer (installed separately).
- **Verified backup** to an external drive, with text and PDF copies that open without Inkbound.

| Manuscript | Two languages, side by side |
|---|---|
| ![Manuscript with commented passages](docs/telas/manuscrito.webp) | ![The same chapter in Portuguese and English](docs/telas/lado.webp) |
| **Characters** | **Timeline** |
| ![A character profile with relationships and chapters](docs/telas/personagens.webp) | ![Events before and after the story begins](docs/telas/tempo.webp) |
| **Stories Board** | **Dark theme** |
| ![Blue board with ideas pinned to it](docs/telas/quests.webp) | ![Home screen in the dark theme](docs/telas/inicio-noite.webp) |

The screens show a sample book.

## Technical decisions

**Privacy is enforced by code, not by a promise.** Every request from the interface goes through a rule that only accepts the app's own files; everything else is blocked. The rule is a pure function, tested without Electron. Links the writer saves open in the browser, outside the app.
→ [`network-policy.ts`](src/main/network-policy.ts), [`security.ts`](src/main/security.ts)

**The interface never touches the disk.** React runs isolated (`sandbox`, `contextIsolation`, no Node) and talks to the main process through a typed API.
→ [`shared/api.ts`](src/shared/api.ts), [`preload/index.ts`](src/preload/index.ts)

**Each book is a SQLite database in its own folder.** Moving or copying a book means moving a folder. Format changes are numbered migrations.
→ [`migrate.ts`](src/main/storage/migrate.ts), [`migrations/`](src/main/storage/migrations)

**A backup only counts if it opens.** Books are copied with `VACUUM INTO`, and each copy is reopened and checked. A damaged book is copied as it is, with a warning, so it might still be recovered.
→ [`backup-service.ts`](src/main/services/backup-service.ts)

**Development never touches the real books.** The development version always uses a separate test library.
→ [`library-location.ts`](src/main/library-location.ts)

## Technologies

Electron, React, TypeScript, SQLite (the one built into Node), TipTap, PDFKit, Vite and Vitest.

## Running the code

You need Windows and Node.js 24 or newer.

| Command | What it does |
|---|---|
| `npm install` | installs the dependencies |
| `npm run dev` | opens the app in development mode |
| `npm test` | runs the tests |
| `npm run typecheck` | checks the types |
| `npm run package` | builds the program into `dist/win-unpacked/Inkbound.exe` |

The library lives in `D:\Inkbound`, or in the user's folder when there is no `D:` drive. Books never enter this repository.

## Structure

```
src/
├─ main/       main process: database, files, backup and security
├─ preload/    the bridge between the main process and the interface
├─ shared/     types and rules used by both sides
└─ renderer/   the interface, in React
```

The road so far, step by step, is in the [ROADMAP](ROADMAP.md) (in Portuguese).

---

Made by Camila Falaschi.
