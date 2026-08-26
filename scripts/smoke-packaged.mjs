import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import net from 'node:net'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { chromium } from '@playwright/test'
import Database from 'better-sqlite3'

const executablePath = resolve(
  process.argv[2] ?? join('release', 'win-unpacked', 'Gestão Jurídica Local.exe')
)

if (!existsSync(executablePath)) {
  throw new Error(`Executável empacotado não encontrado: ${executablePath}`)
}

async function reservePort() {
  const server = net.createServer()
  await new Promise((resolveListen, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolveListen)
  })
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Não foi possível reservar a porta de smoke.')
  await new Promise((resolveClose, reject) => server.close((error) => error ? reject(error) : resolveClose()))
  return address.port
}

async function waitForCdp(url, process) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (process.exitCode !== null) throw new Error(`O aplicativo encerrou com código ${process.exitCode}.`)
    try {
      const response = await fetch(`${url}/json/version`)
      if (response.ok) return
    } catch {
      // O runtime ainda está inicializando.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 250))
  }
  throw new Error('O protocolo de diagnóstico do smoke não ficou disponível.')
}

async function findDatabase(directory) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true })
  const match = entries.find((entry) => entry.isFile() && entry.name === 'gestao-juridica.sqlite3')
  return match ? join(match.parentPath, match.name) : undefined
}

const testProfile = await mkdtemp(join(tmpdir(), 'legaldesk-packaged-'))
const migrationSourcePath = process.env.LEGALDESK_SMOKE_SOURCE_DATABASE
if (migrationSourcePath) {
  if (!existsSync(migrationSourcePath)) {
    throw new Error(`Banco de origem da migração não encontrado: ${migrationSourcePath}`)
  }
  const sourceDatabase = new Database(migrationSourcePath, { readonly: true })
  try {
    await sourceDatabase.backup(join(testProfile, 'gestao-juridica.sqlite3'))
  } finally {
    sourceDatabase.close()
  }
}
const port = await reservePort()
const cdpUrl = `http://127.0.0.1:${port}`
const output = []
const child = spawn(executablePath, [
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${testProfile}`
], {
  env: {
    ...process.env,
    ELECTRON_RENDERER_URL: 'https://example.com/renderer-nao-confiavel'
  },
  stdio: ['ignore', 'pipe', 'pipe'],
  windowsHide: true
})
child.stdout.on('data', (chunk) => output.push(chunk.toString()))
child.stderr.on('data', (chunk) => output.push(chunk.toString()))

let browser
try {
  await waitForCdp(cdpUrl, child)
  browser = await chromium.connectOverCDP(cdpUrl)
  const page = browser.contexts().flatMap((context) => context.pages())
    .find((candidate) => candidate.url().startsWith('file:'))
  if (!page) throw new Error('O pacote não abriu o renderer local.')

  const rendererErrors = []
  page.on('console', (message) => {
    if (message.type() === 'error') rendererErrors.push(message.text())
  })
  page.on('pageerror', (error) => rendererErrors.push(error.message))
  await page.getByRole('heading', { name: 'Bom dia, Equipe Demo.' }).waitFor()
  const runtime = await page.evaluate(async () => ({
    url: globalThis.location.href,
    title: globalThis.document.title,
    bridge: typeof globalThis.legalDesk,
    node: typeof globalThis.process,
    popupDenied: globalThis.open('https://example.com') === null,
    health: await globalThis.legalDesk.getHealth()
  }))

  if (!runtime.url.startsWith('file:')) throw new Error('O pacote aceitou um renderer externo.')
  if (runtime.bridge !== 'object' || runtime.node !== 'undefined') throw new Error('A fronteira do preload está incorreta.')
  if (!runtime.popupDenied || rendererErrors.length > 0) throw new Error('O renderer produziu erro ou abriu popup.')

  await page.close()
  await new Promise((resolveExit) => {
    if (child.exitCode !== null) return resolveExit()
    child.once('exit', resolveExit)
    setTimeout(resolveExit, 5_000)
  })

  const databasePath = await findDatabase(testProfile)
  if (!databasePath) throw new Error('O pacote não criou o banco no perfil temporário.')
  const database = new Database(databasePath, { readonly: true })
  const databaseProof = {
    integrity: database.pragma('quick_check', { simple: true }),
    foreignKeyViolations: database.pragma('foreign_key_check').length,
    schemaVersion: database.pragma('user_version', { simple: true }),
    contacts: database.prepare('SELECT count(*) AS total FROM contacts').get().total,
    tasks: database.prepare('SELECT count(*) AS total FROM tasks').get().total,
    recurrenceColumns: database.prepare([
      "SELECT count(*) AS total FROM pragma_table_info('tasks')",
      "WHERE name IN ('recurrence', 'series_id')"
    ].join(' ')).get().total,
    auditActorColumn: database.prepare([
      "SELECT count(*) AS total FROM pragma_table_info('audit_events')",
      "WHERE name = 'actor_id'"
    ].join(' ')).get().total,
    auditTriggers: database.prepare([
      "SELECT count(*) AS total FROM sqlite_master WHERE type = 'trigger'",
      "AND name LIKE 'audit_events_prevent_%'"
    ].join(' ')).get().total
  }
  database.close()
  if (
    databaseProof.integrity !== 'ok' ||
    databaseProof.foreignKeyViolations !== 0 ||
    databaseProof.schemaVersion !== 5 ||
    databaseProof.recurrenceColumns !== 2 ||
    databaseProof.auditActorColumn !== 1 ||
    databaseProof.auditTriggers !== 2
  ) {
    throw new Error(`O banco empacotado não passou na prova de integridade/migração: ${JSON.stringify(databaseProof)}`)
  }

  process.stdout.write(JSON.stringify({ runtime, rendererErrors, database: databaseProof }, null, 2) + '\n')
} catch (error) {
  if (output.length > 0) process.stderr.write(output.join(''))
  throw error
} finally {
  await browser?.close().catch(() => undefined)
  if (child.exitCode === null) child.kill()
  const isOwnedProfile =
    dirname(testProfile) === resolve(tmpdir()) && basename(testProfile).startsWith('legaldesk-packaged-')
  if (isOwnedProfile) await rm(testProfile, { recursive: true, force: true })
}
