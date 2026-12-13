import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'
import { queueStatus, withStack } from './stack.mjs'
import { measure } from './metrics.mjs'

const password = randomUUID()
const email = 'browser@example.test'

async function api(path, token, body) {
  const port = path.startsWith('/notifications') ? 18090 : 18080
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = 'Bearer ' + token
  const response = await fetch('http://127.0.0.1:' + port + '/api' + path, {
    method: body ? 'POST' : 'GET',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
  assert.ok(response.ok, path + ' retornou HTTP ' + response.status)
  const content = await response.text()
  if (response.headers.get('content-type')?.includes('application/json')) return JSON.parse(content)
  return content
}

async function login(identifier) {
  const data = await api('/auth/login', null, { identificador: identifier, senha: password })
  assert.ok(data.token)
  return data.token
}

function createHabit(token, nome) {
  return api('/habitos', token, { nome, tipo: 'SIM_NAO', frequencia: 'DIARIO' })
}

async function checkHttp() {
  const identifier = 'api@example.test'
  await api('/auth/register', null, { nome: 'Teste API', email: identifier, senha: password })
  const token = await login(identifier)
  const habit = await createHabit(token, 'Leitura')
  const path = '/habitos/' + habit.id
  const { data } = await api(path + '/concluir', token, {})
  assert.ok((await api(path + '/concluido-hoje', token)).concluidoHoje)
  const history = await api(path + '/historico?de=' + data + '&ate=' + data, token)
  assert.deepEqual(history.datasConcluidas, [data])
  console.log('HTTP: cadastro, login, criação, conclusão e histórico OK')
  return token
}

async function checkNotification(token) {
  await createHabit(token, 'Notificação isolada')
  const deadline = Date.now() + 30000
  let received = false
  while (Date.now() < deadline) {
    const notifications = await api('/notifications', token)
    received = notifications.some(n => n.tipo === 'CRIADO' && n.mensagem.includes('Notificação isolada'))
    if (received) break
    await delay(500)
  }
  queueStatus()
  assert.ok(received, 'Notificação de criação ausente após 30 segundos')
  console.log('Entrega da notificação OK')
}

async function checkBrowser(page, frontend) {
  await page.goto(frontend + '/cadastro')
  await page.fill('#fullName', 'Teste Navegador')
  await page.fill('#identifier', email)
  await page.fill('#password', password)
  await page.fill('#confirmPassword', password)
  await page.click('button[type=submit]')
  await page.waitForURL('**/login')
  await page.fill('#identifier', email)
  await page.fill('#password', password)
  await page.click('button[type=submit]')
  await page.waitForURL('**/dashboard')
  await page.getByRole('button', { name: 'Adicionar hábito' }).click()
  await page.getByPlaceholder('Ex: Meditar').fill('Caminhar')
  await page.getByRole('button', { name: 'Salvar Hábito' }).click()
  await page.getByRole('button', { name: 'Concluir', exact: true }).click()
  const done = page.getByRole('button', { name: 'Desconcluir' })
  await done.waitFor()
  await page.reload()
  await done.waitFor()
  await page.getByTitle('Ver Histórico').click()
  await page.waitForURL('**/history')
  await page.waitForLoadState('networkidle')
  assert.equal(await page.locator('.history-stat-value').first().textContent(), '1')
  console.log('Navegador: cadastro, login, criação, conclusão, recarga e histórico OK')
}

async function dashboard(page, frontend, database, count) {
  await measure(page, database, 'Dashboard com ' + count, async () => {
    await page.goto(frontend + '/dashboard')
    await page.getByTitle('Ver Histórico').last().waitFor()
    assert.equal(await page.getByTitle('Ver Histórico').count(), count)
  })
}

async function benchmark(page, frontend, database) {
  await dashboard(page, frontend, database, 1)
  const token = await login(email)
  for (let index = 2; index <= 50; index++) {
    await createHabit(token, 'Hábito ' + String(index).padStart(2, '0'))
  }
  await dashboard(page, frontend, database, 50)
  await page.goto(frontend + '/rotina')
  await page.waitForLoadState('networkidle')
  const end = await page.inputValue('#endDate')
  for (const days of [7, 30]) {
    const start = new Date(end)
    start.setUTCDate(start.getUTCDate() - days + 1)
    await measure(page, database, 'Rotina com 50 hábitos em ' + days + ' dias', async () => {
      const response = page.waitForResponse('**/dashboard/historico?*')
      await page.fill('#startDate', start.toISOString().slice(0, 10))
      assert.equal((await (await response).json()).historico.length, days)
    })
  }
}

await withStack(async (frontend, database) => {
  const token = await checkHttp()
  await checkNotification(token)
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(60000)
    page.on('response', response => {
      if (!response.ok()) console.log(response.status(), new URL(response.url()).pathname)
    })
    await checkBrowser(page, frontend)
    if (!process.argv.includes('--local')) await benchmark(page, frontend, database)
  } finally {
    await browser.close()
  }
})
