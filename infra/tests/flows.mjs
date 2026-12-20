import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'
import { checkSessionStatus } from './sessions.mjs'
import { compose, withStack } from './stack.mjs'
import { checkNotifications, checkRecovery } from './recovery.mjs'
import { checkDailyProgress, checkCorrection, checkChanges } from './progress.mjs'
import { checkDashboard } from './dashboard.mjs'
import { checkCalendar } from './calendar.mjs'
import { measure } from './metrics.mjs'

const habitPort = process.env.TEST_HABITO_PORT || 18080
const notificationPort = process.env.TEST_NOTIFICATION_PORT || 18090
const profileUrl = 'http://127.0.0.1:' + habitPort + '/api/usuarios/atual'
const password = randomUUID()
const email = 'browser@example.test'

async function api(path, token, body, method = body ? 'POST' : 'GET', expected, revision) {
  const port = path.startsWith('/notifications') ? notificationPort : habitPort
  const headers = { 'Content-Type': 'application/json' }
  if (revision) headers['If-Match'] = revision
  if (token) headers.Authorization = 'Bearer ' + token
  const response = await fetch('http://127.0.0.1:' + port + '/api' + path, {
    method,
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
  if (Array.isArray(expected)) assert.ok(expected.includes(response.status), path + ' retornou HTTP ' + response.status)
  else if (expected) assert.equal(response.status, expected, method + ' ' + path)
  else assert.ok(response.ok, path + ' retornou HTTP ' + response.status)
  if (!response.ok) {
    const error = await response.json()
    assert.deepEqual(Object.keys(error).sort(), ['error', 'errors', 'message', 'status', 'timestamp'])
    assert.equal(error.status, response.status)
    assert.ok(error.message && error.timestamp)
    assert.ok(!JSON.stringify(error).includes(password))
    return error
  }
  const content = await response.text()
  if (response.headers.get('content-type')?.includes('application/json')) {
    const result = JSON.parse(content)
    if (result.revisao) assert.equal(response.headers.get('etag'), result.revisao)
    return result
  }
  return content
}

async function currentRevision(token) {
  const response = await fetch(profileUrl, {
    headers: { Authorization: 'Bearer ' + token },
  })
  assert.equal(response.status, 200)
  const revision = response.headers.get('etag')
  assert.ok(revision)
  await response.body.cancel()
  return revision
}

async function login(identifier) {
  const data = await api('/auth/login', null, { identificador: identifier, senha: password })
  assert.ok(data.token)
  return data.token
}

function createHabit(token, nome) {
  return api('/habitos', token, { nome, tipo: 'SIM_NAO', frequencia: 'DIARIO' })
}

async function checkApiConfiguration(frontend, token) {
  const notifications = 'http://127.0.0.1:' + notificationPort + '/api/notifications'
  for (const url of [profileUrl, notifications]) {
    const { origin } = new URL(url)
    const health = await fetch(origin + '/actuator/health')
    assert.equal(health.status, 200)
    assert.deepEqual(await health.json(), { status: 'UP' })
    for (const endpoint of ['/actuator', '/actuator/info', '/actuator/metrics']) {
      const response = await fetch(origin + endpoint, { headers: { Authorization: 'Bearer ' + token } })
      assert.equal(response.status, 403, endpoint)
      await response.body?.cancel()
    }

    const preflight = from => fetch(url, {
      method: 'OPTIONS',
      headers: {
        Origin: from,
        'Access-Control-Request-Method': 'PUT',
        'Access-Control-Request-Headers': url === profileUrl
          ? 'authorization,content-type,if-match' : 'authorization,content-type',
      },
    })
    const allowed = await preflight(frontend)
    assert.ok(allowed.ok)
    assert.equal(allowed.headers.get('access-control-allow-origin'), frontend)
    assert.equal(allowed.headers.get('access-control-allow-credentials'), null)
    await allowed.body?.cancel()
    const denied = await preflight('http://127.0.0.1.example.test:5173')
    assert.equal(denied.status, 403)
    assert.equal(denied.headers.get('access-control-allow-origin'), null)
    await denied.body?.cancel()
  }
  const removed = await fetch(notifications + '/test?titulo=Teste&mensagem=Teste', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token },
  })
  assert.ok([404, 405].includes(removed.status))
  await removed.body?.cancel()
  await api('/habitos?status=ATRASADO', token, undefined, 'GET', 400)
  console.log('Origens do frontend, saúde das APIs e remoção da rota de teste e do status antigo OK')
}

async function checkHttp() {
  const identifier = 'api@example.test'
  await api('/auth/register', null, { nome: 'Teste API', email: identifier, senha: password })
  const token = await login(identifier)
  const profile = '/usuarios/atual'
  const user = { nome: 'Teste API', email: identifier }
  assert.deepEqual(await api(profile, token), user)
  await api(profile, null, undefined, 'GET', 401)
  await api('/auth/login', null, { senha: password }, 'POST', 400)
  await api('/auth/login', null, { identificador: identifier, senha: randomUUID() }, 'POST', 401)
  await api('/auth/register', null, { nome: user.nome, senha: password }, 'POST', 400)
  await api('/auth/register', null, { ...user, senha: password }, 'POST', 409)
  for (const fields of [{ nome: ' ' }, { email: 'invalido' }, { telefone: '123' }, { email: null }]) {
    const error = await api(profile, token, { ...user, ...fields }, 'PUT', 400)
    assert.ok(Object.keys(error.errors).length)
  }
  await api(profile, token, { ...user, senha: password }, 'PUT', 400)
  assert.deepEqual(await api(profile, token), user)
  const both = { ...user, telefone: '+5511900000001' }
  await api(profile, token, both, 'PUT', 428)
  const revision = await currentRevision(token)
  assert.deepEqual(await api(profile, token, both, 'PUT', 200, revision), both)
  await api(profile, token, user, 'PUT', 412, revision)
  const updated = await currentRevision(token)
  assert.deepEqual(await api(profile, token, { ...user, telefone: ' ' }, 'PUT', 200, updated), user)

  // Duas gravações válidas com a mesma revisão devem ter um só vencedor.
  const original = await currentRevision(token)
  const results = await Promise.all(['Primeira', 'Segunda'].map(nome =>
    fetch(profileUrl, {
      method: 'PUT',
      headers: { Authorization: 'Bearer ' + token, 'If-Match': original, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...user, nome }),
    })))
  assert.deepEqual(results.map(r => r.status).sort(), [200, 412])
  for (const response of results) await response.body.cancel()
  await api(profile, token, user, 'PUT', 200, await currentRevision(token))
  await api('/habitos', token, { nome: '' }, 'POST', 400)
  await api('/habitos', token, { nome: 'Ler', tipo: 'QUANTITATIVO' }, 'POST', 400)
  const originalEvent = await checkNotifications(api, token)
  const habit = await createHabit(token, 'Leitura')
  assert.deepEqual(habit, {
    id: habit.id, revisao: habit.revisao, registradoHoje: false, nome: 'Leitura', tipo: 'SIM_NAO', frequencia: 'DIARIO', concluido: false,
    progresso: 0, status: 'PENDENTE', streakAtual: 0,
    dataConsulta: habit.dataConsulta, inicioPeriodo: habit.dataConsulta, fimPeriodo: habit.dataConsulta,
    criadoEm: habit.criadoEm, atualizadoEm: habit.atualizadoEm,
  })
  assert.ok(habit.id && habit.criadoEm && habit.atualizadoEm)
  const path = '/habitos/' + habit.id
  const revisionOfHabit = async () => (await api(path, token)).revisao
  assert.ok(habit.revisao)
  await api(path + '/concluir', token, {}, 'POST', 428)
  const { data, conclusaoId } = await api(path + '/concluir', token, {}, 'POST', 200, habit.revisao)
  assert.ok(conclusaoId)
  assert.equal(habit.dataConsulta, data)
  assert.equal(habit.criadoEm.split('T')[0], data)
  assert.equal((await api(path + '/concluir', token, {}, 'POST', 200, await revisionOfHabit())).conclusaoId, conclusaoId)
  assert.ok((await api(path + '/concluido-hoje', token)).concluidoHoje)
  const history = await api(path + '/historico?de=' + data + '&ate=' + data, token)
  assert.deepEqual(history.datasConcluidas, [data])
  assert.deepEqual(await api(path + '/stats', token), {
    habitoId: habit.id, nomeHabito: habit.nome, streakAtual: 1, concluidoHoje: true,
    totalConclusoes: 1, concluidasEsteMes: 1, historico: [data], dataConsulta: data,
  })
  const renamed = await api(path, token, {
    nome: 'Ler', concluido: false, progresso: 0, status: 'PENDENTE',
  }, 'PUT', 200, await revisionOfHabit())
  assert.equal(renamed.nome, 'Ler')
  assert.equal(renamed.concluido, true)
  assert.equal(renamed.progresso, 100)
  assert.equal(renamed.status, 'CONCLUIDO')
  await api(path + '/concluir?valor=1', token, {}, 'POST', 400, renamed.revisao)
  await api(path + '/desconcluir', token, {}, 'POST', 200, await revisionOfHabit())
  await api(path + '/desconcluir', token, {}, 'POST', 200, await revisionOfHabit())
  assert.equal((await api(path + '/stats', token)).totalConclusoes, 0)
  console.log('HTTP: cadastro, login, perfil, validação, criação, conclusão, estatísticas e histórico OK')
  return { token, originalEvent }
}

async function checkBrowser(page, frontend, database) {
  await page.goto(frontend + '/cadastro')
  await page.fill('#fullName', 'Teste Navegador')
  await page.fill('#identifier', email)
  await page.fill('#password', password)
  await page.fill('#confirmPassword', password)
  await page.click('button[type=submit]')
  await page.waitForURL('**/login')
  await signIn(page, email)
  const bell = page.getByRole('button', { name: 'Notificações' })
  await bell.click()
  await page.getByText(/Ao criar, editar ou excluir um hábito/).waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Adicionar hábito' }).click()
  assert.equal(await page.getByText('Habilitar Notificações').count(), 0)
  await page.getByPlaceholder('Ex: Meditar').fill('Caminhar')
  await page.getByRole('button', { name: 'Salvar Hábito' }).click()
  await page.getByRole('button', { name: 'Concluir', exact: true }).click()
  const done = page.getByRole('button', { name: 'Desconcluir' })
  await done.waitFor()
  await page.reload()
  await done.waitFor()
  await bell.getByText('1', { exact: true }).waitFor()
  // A mesma notificação cai no dia anterior em São Paulo e no ano seguinte em UTC.
  const [update] = await database.execute(
    "UPDATE mindfocus_test.notificacoes n JOIN mindfocus_test.usuarios u ON u.id = n.usuario_id " +
    "SET n.criada_em = '2027-01-01 01:05:00' WHERE u.email = ?", [email])
  assert.equal(update.affectedRows, 1)
  await bell.click()
  const notifications = page.getByRole('region', { name: 'Notificações' })
  await notifications.getByText('Você criou o hábito “Caminhar”.').waitFor()
  assert.equal(await notifications.getByRole('article').count(), 1)
  const time = notifications.locator('time')
  assert.equal(await time.getAttribute('datetime'), '2027-01-01T01:05:00Z')
  const localTime = process.argv.includes('--local') ? '01/01/2027 01:05:00' : '31/12/2026 22:05:00'
  assert.equal((await time.innerText()).replace(',', ''), localTime)
  await notifications.getByRole('button', { name: 'Marcar como lida' }).click()
  await notifications.getByText('Lida', { exact: true }).waitFor()
  assert.equal(await bell.locator('.mf-notif-count').count(), 0)
  await page.keyboard.press('Escape')
  await page.reload()
  await bell.click()
  await notifications.getByText('Lida', { exact: true }).waitFor()
  assert.equal(await bell.locator('.mf-notif-count').count(), 0)
  await bell.click()
  await page.getByTitle('Ver Histórico').click()
  await page.waitForURL('**/history')
  await page.waitForLoadState('networkidle')
  assert.equal(await page.locator('.history-stat-value').first().textContent(), '1')
  console.log('Navegador: cadastro, login, criação, conclusão, recarga e histórico OK')
}

async function checkHabitEdit(page, frontend, database) {
  const token = await login(email)
  await page.goto(frontend + '/dashboard')
  await page.getByRole('button', { name: 'Adicionar hábito' }).click()
  await page.fill('#habit-name', 'Ler')
  await page.getByRole('radio', { name: 'Quantitativo' }).check()
  await page.fill('#habit-meta', '10')
  await page.fill('#habit-unidade', 'páginas')
  await page.getByRole('button', { name: 'Salvar Hábito' }).click()
  const card = page.getByRole('article').filter({ hasText: 'Ler' })
  await card.waitFor()
  const [habit] = await api('/habitos?nome=Ler', token)
  const path = '/habitos/' + habit.id

  for (const valor of [4, 10]) {
    const progresso = valor * 10
    const concluido = valor === 10
    const status = concluido ? 'CONCLUIDO' : 'PENDENTE'
    const nome = concluido ? 'Ler um capítulo' : 'Ler um livro'
    await card.getByRole('button', { name: valor === 4 ? 'Registrar Progresso' : 'Corrigir progresso' }).click()
    await card.getByRole('spinbutton').fill(String(valor))
    await card.getByRole('button', { name: 'Confirmar' }).click()
    await card.getByText(progresso + '%', { exact: true }).waitFor()
    const { dataConsulta } = await api(path + '/stats', token)
    const readRows = async () => {
      const [rows] = await database.execute(
        'SELECT BIN_TO_UUID(c.id) AS id, c.valor, h.progresso, h.status, h.concluido + 0 AS concluido ' +
        'FROM mindfocus_test.habitos h JOIN mindfocus_test.habitos_concluidos c ON c.habito_id = h.id ' +
        'WHERE h.id = UUID_TO_BIN(?) AND c.date = ?', [habit.id, dataConsulta])
      return rows
    }
    const before = await readRows()
    assert.equal(before.length, 1)
    assert.deepEqual(before[0], { id: before[0].id, valor, progresso, status, concluido: Number(concluido) })

    await card.getByTitle('Editar').click()
    await page.fill('#habit-name', nome)
    const save = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith('/api' + path))
    await page.getByRole('button', { name: 'Salvar alterações' }).click()
    const response = await save
    assert.equal(response.status(), 200)
    const config = { nome, tipo: 'QUANTITATIVO', frequencia: 'DIARIO', metaValor: 10, unidade: 'páginas' }
    assert.deepEqual(response.request().postDataJSON(), config)
    await card.getByRole('heading', { name: nome }).waitFor()
    await page.reload()
    await card.getByRole('heading', { name: nome }).waitFor()
    assert.equal(await card.locator('.mf-quant-value').innerText(), valor + ' páginas')
    assert.equal(await card.locator('.mf-quant-meta').innerText(), '/ 10 páginas')
    assert.equal(await card.locator('.mf-quant-percent').innerText(), progresso + '%')
    await card.getByRole('button', { name: 'Corrigir progresso' }).waitFor()
    assert.equal(await card.getByText(concluido ? '1 dia seguido' : '0 dias seguidos').count(), 1)
    const saved = await api(path, token)
    assert.deepEqual(saved, { ...habit, ...config, progresso, status, concluido,
      registradoHoje: true, revisao: saved.revisao, valorHoje: valor, streakAtual: Number(concluido), atualizadoEm: saved.atualizadoEm })
    const history = await api(path + '/historico-progresso?de=' + dataConsulta + '&ate=' + dataConsulta, token)
    assert.deepEqual(history.historico, [{
      data: dataConsulta, previsto: true, frequencia: 'DIARIO', valor, progresso, tipo: config.tipo, metaValor: config.metaValor, unidade: config.unidade,
    }])
    assert.deepEqual(await readRows(), before)
  }
  const before = await api(path, token)
  for (const metaValor of [0, -1]) {
    await api(path, token, { nome: 'Ler', metaValor }, 'PUT', 400, before.revisao)
  }
  const current = await api(path, token, {
    nome: 'Ler', metaValor: 20, unidade: ' páginas ', frequencia: 'SEMANAL',
  }, 'PUT', 200, before.revisao)
  assert.equal(current.metaValor, 20)
  assert.equal(current.unidade, 'páginas')
  assert.equal(current.frequencia, 'SEMANAL')
  assert.equal(current.progresso, 50)
  assert.equal(current.concluido, false)
  assert.equal(current.status, 'PENDENTE')
  const renamed = await api(path, token, { nome: 'Leitura' }, 'PUT', 200, current.revisao)
  assert.deepEqual(renamed, { ...current, nome: 'Leitura', revisao: renamed.revisao, atualizadoEm: renamed.atualizadoEm })
  await checkChanges(page, database, api, token, await api(path, token))
  console.log('Edição em 4/10 e 10/10: cartão após recarga, API, histórico e registro único no MySQL OK')
  await checkCorrection(page, database, api, token)
}

async function signIn(page, identifier) {
  await page.fill('#identifier', identifier)
  await page.fill('#password', password)
  await page.click('button[type=submit]')
  await page.waitForURL('**/dashboard')
  await page.locator('.mf-header-title').waitFor()
}

async function assertFits(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'Rolagem horizontal em ' + new URL(page.url()).pathname)
}

async function editProfile(page, name) {
  await page.getByRole('button', { name: 'Perfil', exact: true }).click()
  await page.getByRole('button', { name: 'Editar Perfil' }).click()
  assert.equal(await page.locator('input[type=password]').count(), 0)
  await assertFits(page)
  await page.fill('#nome', name)
  await page.getByRole('button', { name: 'Salvar Alterações' }).click()
  await page.locator('.profile-success').waitFor()
  const updated = page.getByText(name, { exact: true })
  await updated.waitFor()
  await page.reload()
  await updated.waitFor()
  await assertFits(page)
  await page.getByRole('button', { name: 'Voltar' }).click()
  await page.getByText('Olá, ' + name, { exact: true }).waitFor()
}

async function assertSignedOut(page, frontend) {
  await page.waitForURL('**/login')
  assert.equal(await page.evaluate(() => localStorage.getItem('authToken') === null), true)
  await page.reload()
  await page.goto(frontend + '/profile')
  await page.waitForURL('**/login')
}

async function checkConcurrentEdit(page, frontend) {
  const stale = await page.context().newPage()
  try {
    await stale.goto(frontend + '/profile')
    await stale.getByRole('button', { name: 'Editar Perfil' }).click()
    await stale.fill('#nome', 'Nome preservado')
    await page.getByRole('button', { name: 'Perfil', exact: true }).click()
    await page.getByRole('button', { name: 'Editar Perfil' }).click()
    const phone = '+5511900000003'
    await page.fill('#telefone', phone)
    await page.getByRole('button', { name: 'Salvar Alterações' }).click()
    await page.locator('.profile-success').waitFor()
    await stale.getByRole('button', { name: 'Salvar Alterações' }).click()
    await stale.getByRole('button', { name: 'Recarregar perfil' }).click()
    await stale.locator('.profile-success').waitFor()
    assert.equal(await stale.inputValue('#nome'), 'Nome preservado')
    assert.equal(await stale.inputValue('#telefone'), phone)
    await stale.getByRole('button', { name: 'Salvar Alterações' }).click()
    await stale.getByRole('button', { name: 'Editar Perfil' }).waitFor()
    await page.reload()
    await page.getByText('Nome preservado', { exact: true }).waitFor()
    await page.getByText(phone, { exact: true }).waitFor()
    await page.getByRole('button', { name: 'Voltar' }).click()
    console.log('Perfil: conflito em duas abas resolvido sem perder telefone nem rascunho')
  } finally {
    await stale.close()
  }
}

async function checkSession(page, frontend) {
  await checkConcurrentEdit(page, frontend)
  await editProfile(page, 'Perfil Desktop')
  const profile = '**/api/usuarios/atual'
  for (const failure of [route => route.abort(), route => route.fulfill({ status: 503 })]) {
    await page.route(profile, failure, { times: 1 })
    await page.reload()
    await page.getByRole('button', { name: 'Tentar novamente' }).click()
    await page.getByText('Olá, Perfil Desktop').waitFor()
  }

  const unauthorized = route => route.fulfill({ status: 401, json: { message: 'Sessão expirada.' } })
  await page.route('**/api/notifications**', unauthorized)
  await page.reload()
  await page.getByRole('button', { name: 'Notificações' }).click()
  await page.getByText(/Notificações indisponíveis/).waitFor()
  await page.getByTitle('Ver Histórico').first().click()
  await page.waitForURL('**/history')
  await page.unroute('**/api/notifications**')

  await page.route(profile, unauthorized, { times: 1 })
  await page.reload()
  await assertSignedOut(page, frontend)
  await signIn(page, email)
  const session = await page.evaluate(() => localStorage.getItem('authToken'))
  await checkSessionStatus(session, 200)
  const logout = page.waitForResponse('**/api/auth/logout')
  await page.getByRole('button', { name: 'Sair' }).click()
  assert.equal((await logout).status(), 200)
  await checkSessionStatus(session, 401)
  await assertSignedOut(page, frontend)
  console.log('Desktop: perfil, recarga, rede, 503, notificações isoladas, expiração simulada e saída OK')
}

async function checkDeletion(page, frontend, database, firstToken) {
  const phone = '+5511900000002'
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(frontend + '/cadastro')
  await page.getByRole('button', { name: 'Telefone' }).click()
  await page.fill('#fullName', 'Teste Celular')
  await page.fill('#identifier', '123')
  await page.fill('#password', password)
  await page.fill('#confirmPassword', password)
  await page.click('button[type=submit]')
  await page.getByRole('alert').waitFor()
  await page.fill('#identifier', phone)
  await assertFits(page)
  await page.click('button[type=submit]')
  await page.waitForURL('**/login')
  await signIn(page, phone)
  await editProfile(page, 'Perfil Celular')
  const browserToken = await page.evaluate(() => localStorage.getItem('authToken'))
  const token = await login(phone)
  assert.ok(browserToken && browserToken !== token)
  const user = { nome: 'Perfil Celular', telefone: phone }
  assert.deepEqual(await api('/usuarios/atual', token), user)
  await api('/usuarios/atual', token, { ...user, email }, 'PUT', 409, await currentRevision(token))
  assert.deepEqual(await api('/usuarios/atual', token), user)
  assert.deepEqual(await api('/habitos', token), [])
  assert.deepEqual(await api('/notifications', token), [])
  const [other] = (await api('/notifications', firstToken)).filter(n => !n.lida)
  const otherPath = '/notifications/' + other.id
  for (const [method, suffix] of [['GET', ''], ['PUT', '/read']]) {
    const response = await fetch('http://127.0.0.1:' + notificationPort + '/api' + otherPath + suffix, {
      method, headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(15000),
    })
    assert.equal(response.status, 403)
    await response.body?.cancel()
  }
  assert.equal((await api(otherPath, firstToken)).lida, false)
  const first = await api('/habitos', firstToken)
  const firstId = (await api('/habitos/dashboard/usuario', firstToken)).usuarioId
  await api('/usuarios/' + firstId, token, undefined, 'GET', 404)
  await api('/habitos/' + first[0].id + '/stats', token, undefined, 'GET', 404)
  await api('/habitos/' + first[0].id + '/concluir', token, {}, 'POST', 404)
  await api('/habitos/' + first[0].id + '/desconcluir', token, {}, 'POST', 404)

  const { usuarioId } = await api('/habitos/dashboard/usuario', token)
  const habit = await createHabit(token, 'Hábito do celular')
  await api('/habitos/' + habit.id + '/concluir', token, {}, 'POST', 200, habit.revisao)
  const counts = async () => {
    const [rows] = await database.execute(
      'SELECT (SELECT COUNT(*) FROM mindfocus_test.usuarios WHERE id = UUID_TO_BIN(?)) AS usuarios, ' +
      '(SELECT COUNT(*) FROM mindfocus_test.sessoes WHERE usuario_id = UUID_TO_BIN(?)) AS sessoes, ' +
      '(SELECT COUNT(*) FROM mindfocus_test.habitos WHERE usuario_id = UUID_TO_BIN(?)) AS habitos, ' +
      '(SELECT COUNT(*) FROM mindfocus_test.habitos_concluidos WHERE habito_id = UUID_TO_BIN(?)) AS registros, ' +
      '(SELECT COUNT(*) FROM mindfocus_test.notificacoes WHERE usuario_id = UUID_TO_BIN(?)) AS notificacoes',
      [usuarioId, usuarioId, usuarioId, habit.id, usuarioId])
    return rows[0]
  }
  const deadline = Date.now() + 30000
  while ((await counts()).notificacoes === 0 && Date.now() < deadline) await delay(250)
  assert.deepEqual(await counts(), { usuarios: 1, sessoes: 2, habitos: 1, registros: 1, notificacoes: 1 })
  await page.getByRole('button', { name: 'Notificações' }).click()
  await page.getByText('Você criou o hábito “Hábito do celular”.').waitFor()
  await assertFits(page)
  await page.getByRole('button', { name: 'Marcar como lida' }).click()
  await page.getByText('Lida', { exact: true }).waitFor()
  assert.equal(await api('/notifications/unread/count', token), 0)
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Perfil', exact: true }).click()
  page.on('dialog', dialog => dialog.accept())
  const remove = page.getByRole('button', { name: 'Deletar Conta' })
  await page.route('**/api/usuarios/atual', route => route.fulfill({ status: 503 }), { times: 1 })
  await remove.click()
  await page.getByRole('alert').waitFor()
  await remove.click()
  await assertSignedOut(page, frontend)
  await checkSessionStatus(browserToken, 401)
  await checkSessionStatus(token, 401)
  assert.deepEqual(await counts(), { usuarios: 0, sessoes: 0, habitos: 0, registros: 0, notificacoes: 1 })
  assert.deepEqual(await api('/habitos', firstToken), first)
  assert.equal((await api('/usuarios/atual', firstToken)).nome, 'Teste API')
  console.log('Celular: telefone, edição, isolamento, erro e exclusão OK. Uma notificação permaneceu.')
}

const routineLimits = {
  '/api/usuarios/atual': 2,
  '/api/habitos/dashboard/historico': 3,
}
const dashboardLimits = {
  ...routineLimits,
  '/api/habitos': 4,
  '/api/habitos/dashboard/usuario': 3,
  '/api/notifications/unread/count': 2,
}

function checkLimits(rows, limits) {
  assert.deepEqual(Object.keys(rows).sort(), Object.keys(limits).sort())
  for (const [path, limit] of Object.entries(limits)) {
    assert.equal(rows[path].chamadas, 1, 'GET repetido em ' + path)
    assert.ok(rows[path].selects <= limit, path + ' excedeu ' + limit + ' SELECTs')
  }
}

async function dashboard(page, frontend, database, count) {
  const rows = await measure(page, database, 'Dashboard com ' + count, async () => {
    await page.goto(frontend + '/dashboard')
    await page.getByTitle('Ver Histórico').last().waitFor()
    assert.equal(await page.getByTitle('Ver Histórico').count(), count)
    await page.locator('.bars [role=img]').last().waitFor()
  })
  checkLimits(rows, dashboardLimits)
  return cost(rows)
}

function cost(rows) {
  return Object.fromEntries(Object.entries(rows).map(([path, { chamadas, selects }]) => [path, { chamadas, selects }]))
}

async function routine(page, frontend, database, count) {
  const rows = await measure(page, database, `Abertura da rotina com ${count} ${count === 1 ? 'hábito' : 'hábitos'}`, async () => {
    await page.goto(frontend + '/rotina')
    await page.locator('#endDate').waitFor()
    assert.equal(await page.locator('.history-day').count(), 31)
  })
  checkLimits(rows, routineLimits)
  return cost(rows)
}

async function benchmark(page, frontend, database) {
  const firstDashboard = await dashboard(page, frontend, database, 1)
  const firstRoutine = await routine(page, frontend, database, 1)
  const token = await login(email)
  for (let index = 2; index <= 50; index++) {
    await createHabit(token, 'Hábito ' + String(index).padStart(2, '0'))
  }
  assert.deepEqual(await dashboard(page, frontend, database, 50), firstDashboard)
  assert.deepEqual(await routine(page, frontend, database, 50), firstRoutine)
  const end = await page.inputValue('#endDate')
  for (const days of [7, 30]) {
    const start = new Date(end)
    start.setUTCDate(start.getUTCDate() - days + 1)
    const rows = await measure(page, database, 'Rotina com 50 hábitos em ' + days + ' dias', async () => {
      const response = page.waitForResponse('**/dashboard/historico?*')
      await page.fill('#startDate', start.toISOString().slice(0, 10))
      const { historico } = await (await response).json()
      assert.equal(historico.length, days)
      assert.deepEqual(historico.at(-1), { data: end, concluidos: 1, totalHabitos: 50, percentual: 2, comProgresso: 1 })
      assert.ok(historico.slice(0, -1).every(day => day.totalHabitos === 0 && day.concluidos === 0))
    })
    const path = '/api/habitos/dashboard/historico'
    assert.deepEqual(cost(rows), { [path]: firstRoutine[path] })
  }
}

await withStack(async (frontend, database) => {
  const { token, originalEvent } = await checkHttp()
  await checkApiConfiguration(frontend, token)
  await checkDailyProgress(database, api, token)
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
  try {
    const context = await browser.newContext({
      timezoneId: process.argv.includes('--local') ? 'UTC' : 'America/Sao_Paulo',
    })
    const page = await context.newPage()
    page.setDefaultTimeout(60000)
    page.on('response', response => {
      if (!response.ok()) console.log(response.status(), new URL(response.url()).pathname)
    })
    await checkBrowser(page, frontend, database)
    await checkDashboard(context, frontend)
    await checkHabitEdit(page, frontend, database)
    await checkCalendar(page, frontend, database, api, await login(email))
    if (!process.argv.includes('--local')) await benchmark(page, frontend, database)
    await checkSession(page, frontend)
    await checkDeletion(page, frontend, database, token)
  } finally {
    await browser.close()
  }
  await checkRecovery(database, originalEvent)

  // Deixar o broker indisponível apenas no fim do segundo perfil, antes de remover a pilha.
  if (process.argv.includes('--local')) {
    compose('stop', 'rabbitmq')
    const habit = await createHabit(token, 'Teste sem broker')
    assert.equal((await api('/habitos/' + habit.id, token)).nome, habit.nome)
    const notices = await api('/notifications', token)
    assert.ok(notices.every(item => !item.mensagem.includes(habit.nome)))
    console.log('Criação com RabbitMQ indisponível. Hábito preservado e sem aviso no sino.')
  }
})
