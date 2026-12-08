import { BrowserWindow, nativeTheme } from 'electron'
import type { Theme } from '../shared/api'

// O tema do app é decidido aqui, no processo principal, pelo nativeTheme do Electron.
// Quando ele muda, o Chromium avisa o CSS das telas (media query prefers-color-scheme,
// ver tokens.css). Este arquivo cuida só do que o CSS não alcança: a barra de título
// nativa e a cor de fundo da janela.

export const TITLE_BAR_HEIGHT = 36

// Cores da área dos botões nativos (minimizar, maximizar, fechar), iguais ao design.
// A altura é 2 px menor que a barra para não cobrir as linhas de baixo: o fio dourado
// e a borda (ver TitleBar.module.css).
const TITLE_BAR_OVERLAY = {
  light: { color: '#EAE2D0', symbolColor: '#3A4360', height: TITLE_BAR_HEIGHT - 2 },
  dark: { color: '#0E1527', symbolColor: '#CDD3E0', height: TITLE_BAR_HEIGHT - 2 }
} as const

// Fundo da janela antes de a tela desenhar (evita um clarão branco ao abrir).
const WINDOW_BACKGROUND = { light: '#F3EDE1', dark: '#121A2E' } as const

export function currentTheme(): Theme {
  return nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
}

export function titleBarOverlay(theme: Theme) {
  return TITLE_BAR_OVERLAY[theme]
}

export function windowBackground(theme: Theme): string {
  return WINDOW_BACKGROUND[theme]
}

/** Define o tema inicial (o que estava salvo nas configurações). */
export function initTheme(theme: Theme): void {
  nativeTheme.themeSource = theme
}

/** Escolhe um tema (a seção Aparência, D6); devolve como ficou. */
export function setTheme(theme: Theme): Theme {
  nativeTheme.themeSource = theme
  const now = currentTheme()
  for (const win of BrowserWindow.getAllWindows()) {
    win.setTitleBarOverlay(titleBarOverlay(now))
    win.setBackgroundColor(windowBackground(now))
  }
  return now
}

export function toggleTheme(): Theme {
  nativeTheme.themeSource = currentTheme() === 'dark' ? 'light' : 'dark'
  const theme = currentTheme()
  for (const win of BrowserWindow.getAllWindows()) {
    win.setTitleBarOverlay(titleBarOverlay(theme))
    win.setBackgroundColor(windowBackground(theme))
  }
  return theme
}
