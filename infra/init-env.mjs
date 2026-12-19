import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const file = new URL('.env', import.meta.url)
const template = readFileSync(new URL('.env.example', import.meta.url), 'utf8')
const settings = template.replace(/=$/gm, () => '=' + randomBytes(32).toString('hex'))
try {
  writeFileSync(file, settings, { flag: 'wx', mode: 0o600 })
  console.log('Configuração local criada em infra/.env.')
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  console.log('infra/.env já existe e foi preservado. Confira as variáveis de infra/.env.example.')
}
