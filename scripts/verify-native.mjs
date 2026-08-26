import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import electronPath from 'electron'

const probePath = fileURLToPath(new URL('./native-probe.cjs', import.meta.url))
const result = spawnSync(electronPath, [probePath], {
  encoding: 'utf8',
  env: {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1'
  }
})

if (result.status !== 0) {
  process.stderr.write(result.stderr || 'A prova nativa falhou sem mensagem.')
  process.exit(result.status ?? 1)
}

const proof = JSON.parse(result.stdout)

if (proof.fts5 !== 1 || proof.foreignKeys !== 1 || proof.row !== 'Electron + SQLite') {
  process.stderr.write('A prova nativa retornou dados inconsistentes.')
  process.exit(1)
}

process.stdout.write(JSON.stringify(proof, null, 2) + '\n')
