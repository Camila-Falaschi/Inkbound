import { useEffect, useState } from 'react'
import type { GrammarStatus } from '../../../../shared/grammar'
import styles from './Settings.module.css'

// "Corretor gramatical" na tela Configurações (G1; até o V3 ficava no fim de Meus livros):
// se ele está instalado e ligado, e um botão para testar. O corretor em si aparece no manuscrito (G2). Ele fica em
// D:\Inkbound\Corretor, fora do app, e só liga na primeira revisão.

/** Uma frase com erro de propósito, para o teste achar alguma coisa. */
const SAMPLE = 'Nós vai à praia amanhã.'

type TestState = { status: 'idle' } | { status: 'running' } | { status: 'done'; text: string; ok: boolean }

export function GrammarSection() {
  const [status, setStatus] = useState<GrammarStatus | null>(null)
  const [test, setTest] = useState<TestState>({ status: 'idle' })

  useEffect(() => {
    let current = true
    const read = () =>
      window.inkbound.grammarStatus().then(
        (next) => current && setStatus(next),
        () => {}
      )
    void read()
    // Enquanto liga, confere de novo de vez em quando (leva alguns segundos).
    const timer = setInterval(() => void read(), 1500)
    return () => {
      current = false
      clearInterval(timer)
    }
  }, [])

  async function runTest() {
    setTest({ status: 'running' })
    try {
      const result = await window.inkbound.checkGrammar(SAMPLE, 'pt-BR')
      if (result.status === 'ok') {
        const found = result.issues.map((issue) => `“${SAMPLE.slice(issue.offset, issue.offset + issue.length)}”`).join(', ')
        setTest({ status: 'done', ok: true, text: result.issues.length ? `Funcionou: em “${SAMPLE}”, achou ${found}.` : 'Funcionou, mas não achou o erro de teste.' })
      } else if (result.status === 'not-installed') {
        setTest({ status: 'done', ok: false, text: 'O corretor não está instalado.' })
      } else {
        setTest({ status: 'done', ok: false, text: result.message })
      }
    } catch (error) {
      setTest({ status: 'done', ok: false, text: String(error) })
    }
    setStatus(await window.inkbound.grammarStatus().catch(() => status))
  }

  return (
    <section aria-labelledby="corretor" className={styles.section}>
      <h2 id="corretor" className={styles.title}>
        Corretor gramatical
      </h2>
      <div className={styles.row}>
        <span className={styles.label}>Estado</span>
        <span className={styles.hint} role="status">
          {status ? statusText(status) : 'Lendo…'}
        </span>
        {status && status.state !== 'not-installed' && (
          <button type="button" className={styles.textButton} disabled={test.status === 'running'} onClick={() => void runTest()}>
            {test.status === 'running' ? 'Testando…' : 'Testar'}
          </button>
        )}
      </div>
      {test.status === 'done' && (
        <p className={styles.hint} data-tone={test.ok ? undefined : 'error'}>
          {test.text}
        </p>
      )}
    </section>
  )
}

function statusText(status: GrammarStatus): string {
  switch (status.state) {
    case 'not-installed':
      return `Não instalado: o Java e a LanguageTool vão em ${status.dir}.`
    case 'stopped':
      return `Instalado em ${status.dir}. Liga sozinho na primeira revisão.`
    case 'starting':
      return 'Ligando… (leva alguns segundos)'
    case 'ready':
      return 'Ligado e pronto. Nada sai deste computador.'
    case 'failed':
      return `Não ligou: ${status.message ?? 'motivo desconhecido'} Tenta de novo na próxima revisão.`
  }
}
