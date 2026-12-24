import { describe, expect, it } from 'vitest'
import { splitLinks, webAddress } from './links'

describe('webAddress', () => {
  it('aceita só sites, por http ou https', () => {
    expect(webAddress('https://youtu.be/-m_Kow1fDMo?si=QfSEb')).toBe('https://youtu.be/-m_Kow1fDMo?si=QfSEb')
    expect(webAddress('http://example.com')).toBe('http://example.com/')
    expect(webAddress('www.youtube.com/watch?v=x')).toBe('https://www.youtube.com/watch?v=x')
  })

  it('recusa arquivos, programas, comandos e o que não é endereço', () => {
    for (const raw of [
      'file:///C:/Windows/System32/calc.exe',
      'C:\\Windows\\System32\\calc.exe',
      '\\\\servidor\\pasta',
      'javascript:alert(1)',
      'data:text/html,oi',
      'ms-settings:privacy',
      'mailto:a@example.com',
      'https://',
      'uma música',
      '',
      null,
      { href: 'https://example.com' }
    ]) {
      expect(webAddress(raw)).toBeNull()
    }
  })

  it('recusa endereço com usuário ou senha (parece um site, mas abre outro)', () => {
    expect(webAddress('https://youtube.com@example.com/')).toBeNull()
    expect(webAddress('https://a:b@example.com/')).toBeNull()
  })
})

describe('splitLinks', () => {
  it('separa o link do texto em volta', () => {
    expect(splitLinks('Full Bloom (Ahn Ye-eun) - https://youtu.be/x?si=1')).toEqual([
      { text: 'Full Bloom (Ahn Ye-eun) - ' },
      { text: 'https://youtu.be/x?si=1', url: 'https://youtu.be/x?si=1' }
    ])
    expect(splitLinks('https://a.com/1 e www.b.com fim')).toEqual([
      { text: 'https://a.com/1', url: 'https://a.com/1' },
      { text: ' e ' },
      { text: 'www.b.com', url: 'https://www.b.com/' },
      { text: ' fim' }
    ])
  })

  it('a pontuação do fim é da frase, não do link', () => {
    expect(splitLinks('(ver https://a.com/x).').map((piece) => piece.text)).toEqual(['(ver ', 'https://a.com/x', ').'])
    expect(splitLinks('https://pt.wikipedia.org/wiki/Arken_(cidade)').map((piece) => piece.text)).toEqual([
      'https://pt.wikipedia.org/wiki/Arken_(cidade)'
    ])
  })

  it('sem link, o texto fica inteiro', () => {
    expect(splitLinks('Uma cena no ônibus')).toEqual([{ text: 'Uma cena no ônibus' }])
    expect(splitLinks('file:///C:/x.exe')).toEqual([{ text: 'file:///C:/x.exe' }])
    expect(splitLinks('https://a:b@c.com')).toEqual([{ text: 'https://a:b@c.com' }])
    expect(splitLinks('')).toEqual([])
  })
})
