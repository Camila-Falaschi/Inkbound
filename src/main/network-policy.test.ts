import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { isAllowedRequest, type NetworkPolicy } from './network-policy'

const rendererDir = resolve('out', 'renderer')
const fileInRenderer = pathToFileURL(resolve(rendererDir, 'index.html')).href

const packaged: NetworkPolicy = { rendererDir }
const dev: NetworkPolicy = { rendererDir, devServerUrl: 'http://localhost:5173' }

describe('isAllowedRequest', () => {
  it('bloqueia qualquer site externo, por http ou https', () => {
    for (const policy of [packaged, dev]) {
      expect(isAllowedRequest('https://www.google.com/', policy)).toBe(false)
      expect(isAllowedRequest('http://example.com/livro', policy)).toBe(false)
      expect(isAllowedRequest('https://fonts.googleapis.com/css2?family=Literata', policy)).toBe(false)
      expect(isAllowedRequest('wss://example.com/socket', policy)).toBe(false)
    }
  })

  it('permite os arquivos das telas na versão empacotada', () => {
    expect(isAllowedRequest(fileInRenderer, packaged)).toBe(true)
  })

  it('bloqueia arquivos fora da pasta das telas', () => {
    const outside = pathToFileURL(resolve('outro-lugar', 'segredo.txt')).href
    expect(isAllowedRequest(outside, packaged)).toBe(false)
  })

  it('não se engana com uma pasta vizinha de nome parecido', () => {
    const lookalike = pathToFileURL(resolve('out', 'renderer-falso', 'index.html')).href
    expect(isAllowedRequest(lookalike, packaged)).toBe(false)
  })

  it('em desenvolvimento, permite o servidor do Vite e o canal de atualização', () => {
    expect(isAllowedRequest('http://localhost:5173/src/main.tsx', dev)).toBe(true)
    expect(isAllowedRequest('ws://localhost:5173/', dev)).toBe(true)
  })

  it('em desenvolvimento, bloqueia outras portas da própria máquina', () => {
    expect(isAllowedRequest('http://localhost:8080/', dev)).toBe(false)
    expect(isAllowedRequest('http://127.0.0.1:5173/', dev)).toBe(false)
  })

  it('na versão empacotada, o endereço do Vite não é permitido', () => {
    expect(isAllowedRequest('http://localhost:5173/', packaged)).toBe(false)
  })

  it('permite conteúdo interno da página (data: e blob:)', () => {
    expect(isAllowedRequest('data:image/png;base64,AAAA', packaged)).toBe(true)
    expect(isAllowedRequest('blob:file:///1234-5678', packaged)).toBe(true)
  })

  it('bloqueia endereços inválidos', () => {
    expect(isAllowedRequest('isso não é um endereço', packaged)).toBe(false)
  })
})
