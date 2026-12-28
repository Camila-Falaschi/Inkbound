// Ícones do design, como componentes React.
// Usam stroke="currentColor": herdam a cor do texto onde estão.

interface IconProps {
  size?: number
}

function Svg({
  size = 16,
  strokeWidth = 1.7,
  children
}: IconProps & { strokeWidth?: number; children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

/** Logo: versão em linha do ícone do app (build/icon.svg) — caneta escrevendo no livro, com faísca. */
export function LogoIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      {/* Faísca no alto, à esquerda */}
      <path d="M6 2.2v4.2M3.9 4.3h4.2" />
      {/* Livro aberto e a dobra no meio */}
      <path d="M12 10c-2-1.3-5.5-1.7-9-1v10c3.5-.7 7-.3 9 1 2-1.3 5.5-1.7 9-1v-10c-3.5-.7-7-.3-9 1z" />
      <path d="M12 10v10" />
      {/* Tracinho de tinta na página esquerda */}
      <path d="M6.5 15.2c1-.9 1.8.9 2.9 0" />
      {/* Pena: desenhada em pé, com a ponta em (0,0), depois levada até a
          página direita e inclinada 34 graus, como na mão de quem escreve. */}
      <g transform="translate(15.6 14.6) rotate(34)">
        <path d="M0 0C-1-2-2.6-4-2.6-6L-2-8H2L2.6-6C2.6-4 1-2 0 0Z" />
        <path d="M0-1.2V-4.6" />
        <path d="M-1.6-8.6V-11.2M1.6-8.6V-11.2" />
      </g>
    </Svg>
  )
}

/** Livros na estante (Meus livros). */
/** Início: uma casinha (design: Home.dc.html). */
export function HomeIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />
    </Svg>
  )
}

export function LibraryIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10v16H5.5A1.5 1.5 0 0 1 4 18.5z" />
      <path d="M10 4h4v16h-4" />
      <path d="M14.5 5.2l3.9-1 2.6 15.4-3.9 1z" />
    </Svg>
  )
}

export function PlusIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  )
}

/** Quatro quadrados (Visão geral). */
export function OverviewIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </Svg>
  )
}

/** Folha com texto (Manuscrito). */
export function ManuscriptIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
      <path d="M14 3v6h6" />
      <path d="M8 13h8M8 17h5" />
    </Svg>
  )
}

/** Seta para a direita (item fechado na árvore). Gira 90° pelo CSS quando aberto. */
export function ChevronIcon({ size = 12 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2.2}>
      <path d="M9 6l6 6-6 6" />
    </Svg>
  )
}

/** Três pontos (abre o menu de um item). */
export function MoreIcon({ size = 14 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2.4}>
      <path d="M5.5 12h.01M12 12h.01M18.5 12h.01" />
    </Svg>
  )
}

/** Setas para cima e para baixo (trocar de livro). */
export function SwitchIcon({ size = 14 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M7 10l5-5 5 5M7 14l5 5 5-5" />
    </Svg>
  )
}

/** Brilho de quatro pontas (design de dezembro: "Sortear uma quest", "Pegue essa quest"). */
export function SparkleIcon({ size = 13 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 1 Q12 12 23 12 Q12 12 12 23 Q12 12 1 12 Q12 12 12 1Z" />
    </svg>
  )
}

export function CheckIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Svg>
  )
}

/** Alerta (círculo com exclamação). */
export function AlertIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5.5M12 16.5h.01" />
    </Svg>
  )
}

/** Cadeado (armazenamento local). */
export function LockIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </Svg>
  )
}

/** Stories Board (um broto), como no design antigo das Story Seeds. */
export function SeedIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M12 21v-9" />
      <path d="M12 12c0-3.6-2.6-6.2-7-6.2 0 3.6 2.6 6.2 7 6.2z" />
      <path d="M12 14.5c0-3.1 2.1-5.6 6.2-5.6 0 3.1-2.1 5.6-6.2 5.6z" />
    </Svg>
  )
}

/** Brainstorm (lâmpada): as ideias da história. O design não tem um ícone para ele. */
export function BrainstormIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M9 18h6" />
      <path d="M10 21h4" />
      <path d="M12 3a6 6 0 0 0-3.8 10.6c.7.6 1 1.4 1 2.4h5.6c0-1 .3-1.8 1-2.4A6 6 0 0 0 12 3z" />
    </Svg>
  )
}

/** Commonplace (aspas), como no design. */
export function CommonplaceIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M5 7h5v5c0 3.2-1.6 5.3-4.3 6" />
      <path d="M14 7h5v5c0 3.2-1.6 5.3-4.3 6" />
    </Svg>
  )
}

/** Guild (o distintivo: um escudo com a estrela). */
export function GuildIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M12 3c2.4 1.6 4.8 2 7.4 1.8.8 6.6-1.2 12.7-7.4 16.2C5.8 17.5 3.8 11.4 4.6 4.8 7.2 5 9.6 4.6 12 3z" />
      <path d="M12 8l1.1 2.8L16 12l-2.9 1.2L12 16l-1.1-2.8L8 12l2.9-1.2z" />
    </Svg>
  )
}

/** Seta para a esquerda (anterior), como no fragmento aberto do Commonplace. */
export function ChevronLeftIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2}>
      <path d="M15 6l-6 6 6 6" />
    </Svg>
  )
}

/** Duas pessoas: "Personagens" na sidebar do livro (Characters.dc.html). */
export function CharactersIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" />
      <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.7 3 2.5 3.5 5.2" />
    </Svg>
  )
}

/** Uma linha com dois marcos: "Linha do tempo" na sidebar do livro (Timeline.dc.html). */
export function TimelineIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M12 3v18" />
      <circle cx="12" cy="7" r="2" />
      <circle cx="12" cy="17" r="2" />
      <path d="M14 7h6M4 17h6" />
    </Svg>
  )
}

/** Um alfinete de mapa: "Lugares" na sidebar do livro e na lista de lugares. */
export function PlaceIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
      <circle cx="12" cy="10" r="2.3" />
    </Svg>
  )
}

/** Uma moldura com uma montanha e um sol: "Ilustrações" (D8a). */
export function ImageIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m20.5 16-4.5-4.5-8 8" />
    </Svg>
  )
}

/** Uma janela com a coluna da esquerda: recolher e abrir a sidebar (D4). */
export function PanelIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path d="M9.5 4.5v15" />
    </Svg>
  )
}

/** Quatro cantos para fora: entrar no modo foco (D3). */
export function FocusIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </Svg>
  )
}

/** Uma lista com recuo: o índice dos temas do Brainstorm. */
export function ListIcon({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
      <path d="M2.5 3.5h11M5.5 8h8M5.5 12.5h8" />
    </svg>
  )
}

/** Dois elos de corrente: "Ligar a…" nas notas (Notes.dc.html). */
export function LinkIcon({ size }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2}>
      <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1" />
      <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" />
    </Svg>
  )
}

/** Um papel de recado com a ponta dobrada: "Notas" na sidebar do livro. */
export function NotesIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M5 4h14v10l-6 6H5z" />
      <path d="M13 20v-6h6" />
      <path d="M8.5 9h7M8.5 12.5h4" />
    </Svg>
  )
}

/** Balão de fala (comentário), como no "Comment" do design (CommentAdd.dc.html). */
export function CommentIcon({ size = 15 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={1.8}>
      <path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.4-4.6A7.5 7.5 0 1 1 20 11.5z" />
    </Svg>
  )
}

/** Lupa (busca), como na gaveta do Commonplace do design (SeedTaken.dc.html). */
export function SearchIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={1.8}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4-4" />
    </Svg>
  )
}

/** Alcinha de arrastar (seis pontinhos), como nos cartões da gaveta do Commonplace. */
export function GripIcon({ size = 12 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="9" cy="6" r="1.5" />
      <circle cx="15" cy="6" r="1.5" />
      <circle cx="9" cy="12" r="1.5" />
      <circle cx="15" cy="12" r="1.5" />
      <circle cx="9" cy="18" r="1.5" />
      <circle cx="15" cy="18" r="1.5" />
    </svg>
  )
}

/** Seta para a esquerda, como no "Trazer para o manuscrito" do design (EarlierVersion.dc.html). */
export function ArrowLeftIcon({ size = 13 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={1.9}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </Svg>
  )
}

/** Sortear (setas cruzadas), como no botão "Outro" do fragmento aberto do Commonplace. */
export function ShuffleIcon({ size = 15 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={1.9}>
      <path d="M16 3h5v5" />
      <path d="M4 20L21 3" />
      <path d="M21 16v5h-5" />
      <path d="M15 15l6 6" />
      <path d="M4 4l5 5" />
    </Svg>
  )
}

/** Fechar / tirar (um X), como no × das etiquetas de humor do design. */
export function CloseIcon({ size = 9 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2.6}>
      <path d="M6 6l12 12M18 6L6 18" />
    </Svg>
  )
}

/** Nota musical (fragmento de música no Commonplace), como no design. */
export function MusicIcon({ size = 15 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={1.8}>
      <path d="M9 18V5l11-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
    </Svg>
  )
}

/** Histórico de versões (relógio com seta para trás), como no design. */
export function HistoryIcon({ size = 17 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6" />
      <path d="M3 4v4h4" />
      <path d="M12 8v4l3 2" />
    </Svg>
  )
}

/** Lixeira (cesto com tampa). */
export function TrashIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M4 7h16" />
      <path d="M9 7V4.5h6V7" />
      <path d="M6 7l1 13h10l1-13" />
      <path d="M10 11v6M14 11v6" />
    </Svg>
  )
}

/** Desfazer (seta curva para a esquerda). */
export function UndoIcon({ size = 15 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </Svg>
  )
}

/** Refazer (seta curva para a direita). */
export function RedoIcon({ size = 15 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M15 14l5-5-5-5" />
      <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
    </Svg>
  )
}

/** Um "A" com um traço ondulado embaixo: "Revisar", o corretor gramatical (G2). */
export function SpellCheckIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <path d="m6 15 4.5-11L15 15M7.6 11h5.8" />
      <path d="M4 19.5c1.3-1.3 2.7-1.3 4 0s2.7 1.3 4 0 2.7-1.3 4 0 2.7 1.3 4 0" />
    </Svg>
  )
}

/** Engrenagem: "Configurações" no trilho, como no design (Library.dc.html). */
export function SettingsIcon({ size }: IconProps) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
    </Svg>
  )
}
