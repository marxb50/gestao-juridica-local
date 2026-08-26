import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import process from 'node:process'

const projectRoot = process.cwd()
const packageJson = JSON.parse(await readFile(path.join(projectRoot, 'package.json'), 'utf8'))
const source = path.join(
  projectRoot,
  'release',
  `Gestao-Juridica-Local-Portable-${packageJson.version}-x64.exe`
)
const outputDirectory = path.join(projectRoot, 'exe')
const destination = path.join(outputDirectory, 'gestao-juridica-local.exe')

await mkdir(outputDirectory, { recursive: true })
await copyFile(source, destination)

const bytes = await readFile(destination)
const hash = createHash('sha256').update(bytes).digest('hex').toUpperCase()
await writeFile(
  path.join(outputDirectory, 'SHA256SUMS.txt'),
  `${hash}  gestao-juridica-local.exe\n`,
  'utf8'
)

console.log(`Executável pronto: ${destination}`)
console.log(`SHA-256: ${hash}`)
