import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { askLanguageTool, checkerPaths, checkForm, serverArgs, toIssues } from './language-tool'

describe('LanguageTool: pedido e resposta', () => {
  it('os arquivos ficam na pasta do corretor; o servidor sobe sem "--public" (só 127.0.0.1)', () => {
    const paths = checkerPaths('D:\\Inkbound\\Corretor')
    expect(paths.java).toBe('D:\\Inkbound\\Corretor\\java\\bin\\java.exe')
    expect(paths.serverJar).toBe('D:\\Inkbound\\Corretor\\languagetool\\languagetool-server.jar')
    const args = serverArgs(paths, 8123)
    expect(args).toContain('org.languagetool.server.HTTPServer')
    expect(args.slice(-2)).toEqual(['--port', '8123'])
    expect(args).not.toContain('--public')
  })

  it('no inglês, diz que a língua materna é o português; no português, não', () => {
    expect(Object.fromEntries(new URLSearchParams(checkForm('Nós vai.', 'pt-BR')))).toEqual({ text: 'Nós vai.', language: 'pt-BR' })
    expect(Object.fromEntries(new URLSearchParams(checkForm('She dont.', 'en-US')))).toEqual({
      text: 'She dont.',
      language: 'en-US',
      motherTongue: 'pt-BR'
    })
  })

  it('no italiano, usa o código "it" da LanguageTool e também diz que a língua materna é o português', () => {
    expect(Object.fromEntries(new URLSearchParams(checkForm('Sono andatto.', 'it-IT')))).toEqual({
      text: 'Sono andatto.',
      language: 'it',
      motherTongue: 'pt-BR'
    })
  })

  it('lê os problemas: ortografia ou gramática, no máximo 5 sugestões, pula o que não cabe no texto', () => {
    const response = {
      matches: [
        { offset: 0, length: 7, message: 'Concordância.', replacements: [{ value: 'Nós vamos' }], rule: { id: 'AGREEMENT', issueType: 'grammar' } },
        {
          offset: 9,
          length: 8,
          message: 'Ortografia.',
          replacements: [1, 2, 3, 4, 5, 6].map((n) => ({ value: `s${n}` })),
          rule: { id: 'MORFOLOGIK_RULE_PT_BR', issueType: 'misspelling' }
        },
        { offset: 15, length: 10, message: 'Passa do fim.', rule: { id: 'X' } },
        { offset: 'x', length: 1, message: 'Estranho.' }
      ]
    }
    expect(toIssues(response, 20)).toEqual([
      { offset: 0, length: 7, kind: 'grammar', message: 'Concordância.', replacements: ['Nós vamos'], ruleId: 'AGREEMENT' },
      { offset: 9, length: 8, kind: 'spelling', message: 'Ortografia.', replacements: ['s1', 's2', 's3', 's4', 's5'], ruleId: 'MORFOLOGIK_RULE_PT_BR' }
    ])
    expect(() => toIssues({ nada: true }, 5)).toThrow()
  })

  describe('a conversa por HTTP', () => {
    let server: Server | null = null
    afterEach(() => new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve())))

    function listen(handler: Parameters<typeof createServer>[1]): Promise<number> {
      server = createServer(handler)
      return new Promise((resolve) => server!.listen(0, '127.0.0.1', () => resolve((server!.address() as AddressInfo).port)))
    }

    it('manda o formulário em UTF-8 (acentos inteiros) e lê o JSON', async () => {
      let received = ''
      const port = await listen((req, res) => {
        req.setEncoding('utf8')
        req.on('data', (chunk: string) => (received += chunk))
        req.on('end', () => res.end(JSON.stringify({ matches: [] })))
      })
      await expect(askLanguageTool(port, '/v2/check', checkForm('Não é exceção.', 'pt-BR'))).resolves.toEqual({ matches: [] })
      expect(new URLSearchParams(received).get('text')).toBe('Não é exceção.')
    })

    it('uma resposta de erro vira um erro com o código', async () => {
      const port = await listen((_req, res) => {
        res.statusCode = 500
        res.end('falhou')
      })
      await expect(askLanguageTool(port, '/v2/languages')).rejects.toThrow('500')
    })
  })
})
