import assert from 'node:assert/strict'

// Segurar a primeira resposta real até o Chrome exibir o período mais recente.
async function changePeriod(page, endpoint) {
  const delayed = url => url.pathname.endsWith(endpoint) && url.searchParams.get('ate') === '2025-01-03'
  let release
  const gate = new Promise(resolve => { release = resolve })
  await page.route(delayed, async route => {
    const response = await route.fetch()
    await gate
    await route.fulfill({ response })
  })
  try {
    const first = page.waitForRequest(request => delayed(new URL(request.url())))
    await page.fill('#endDate', '2025-01-03')
    await first
    await page.fill('#endDate', '2025-01-02')
    await page.getByTitle('2025-01-02: 0%').waitFor()
    const late = page.waitForResponse(response => delayed(new URL(response.url())))
    release()
    await (await late).finished()
    await page.waitForLoadState('networkidle')
    assert.equal(await page.inputValue('#endDate'), '2025-01-02')
    assert.equal(await page.locator('.history-day').count(), 3)
    assert.equal(await page.locator('.history-date-item').count(), 3)
    assert.equal(await page.getByTitle('2025-01-03: 0%').count(), 0)
    assert.equal(await page.getByRole('alert').count(), 0)
  } finally {
    release()
    await page.unroute(delayed)
  }
}

// Simular a véspera nos dois históricos. A primeira consulta usa o dia anterior da API.
async function checkHistoryRollover(context, frontend, id, today) {
  const tab = await context.browser().newPage({ storageState: await context.storageState(),
    timezoneId: process.argv.includes('--local') ? 'UTC' : 'America/Sao_Paulo' })
  const before = days => new Date(Date.parse(today) - days * 86400000).toISOString().slice(0, 10)
  let yesterday = true
  try {
    await tab.route('**/api/habitos/**', async route => {
      if (!yesterday) return route.continue()
      const url = new URL(route.request().url())
      if (url.pathname.endsWith('/dashboard/historico') && !url.search) {
        url.searchParams.set('de', before(31))
        url.searchParams.set('ate', before(1))
      }
      const response = await route.fetch({ url: url.href })
      await route.fulfill({ response, json: {
        ...await response.json(), dataConsulta: before(1), msAteProximoDia: 60000,
      } })
    })
    for (const path of ['/rotina', '/habits/' + id + '/history']) {
      yesterday = true
      const now = Date.now()
      await tab.clock.setFixedTime(now)
      await tab.goto(frontend + path)
      await tab.locator('.history-stats').waitFor()
      assert.equal(await tab.inputValue('#endDate'), before(1))
      // Manter o intervalo personalizado no histórico individual e mover o padrão na Rotina.
      const fixed = path !== '/rotina'
      if (fixed) {
        await tab.fill('#endDate', before(2))
        await tab.getByTitle(before(2) + ': 0%').waitFor()
        await tab.locator('.history-day').nth(29).waitFor()
      }
      yesterday = false
      await tab.clock.setFixedTime(now + 61000)
      await tab.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
      await tab.locator('#endDate[max="' + today + '"]').waitFor()
      await tab.locator('.history-stats').waitFor()
      assert.equal(await tab.inputValue('#endDate'), fixed ? before(2) : today)
      assert.equal(await tab.inputValue('#startDate'), fixed ? before(31) : before(30))
    }
  } finally {
    await tab.close()
  }
}

export async function checkCalendar(page, frontend, database, api, token) {
  const nome = 'Estudar'
  const { id, dataConsulta } = await api('/habitos', token, {
    nome, tipo: 'QUANTITATIVO', metaValor: 10, unidade: 'páginas',
  })
  const path = '/habitos/' + id
  const revision = async () => (await api(path, token)).revisao

  // No MySQL descartável, deslocar apenas as datas para simular dois dias já encerrados.
  await database.execute("UPDATE mindfocus_test.habitos SET criado_em = '2024-12-31 23:59:59' WHERE id = UUID_TO_BIN(?)", [id])
  async function saveDay(day, value) {
    const saved = await api(path + '/concluir?valor=' + value, token, {}, 'POST', 200, await revision())
    await database.execute('UPDATE mindfocus_test.habitos_concluidos SET date = ? WHERE id = UUID_TO_BIN(?)',
      [day, saved.conclusaoId])
  }
  await saveDay('2024-12-31', 4)
  await api(path, token, { nome, metaValor: 20, unidade: 'minutos' }, 'PUT', 200, await revision())
  await saveDay('2025-01-01', 20)
  const pending = await api(path, token)
  assert.equal(pending.status, 'PENDENTE')
  assert.equal(pending.progresso, 0)
  assert.equal(pending.valorHoje, undefined)
  await api(path, token, { nome, tipo: 'SIM_NAO' }, 'PUT', 200, await revision())
  for (const route of [path + '/historico', path + '/historico-progresso', '/habitos/dashboard/historico']) {
    for (const query of ['de=2025-01-01&ate=2024-12-31', 'de=2025-02-29&ate=2025-03-01',
      'de=2025-01-01', 'de=2099-01-01&ate=2099-01-02', 'de=2000-01-01&ate=2025-01-01']) {
      await api(route + '?' + query, token, undefined, 'GET', 400)
    }
  }
  const range = '?de=2024-12-31&ate=2025-01-01'
  const individual = await api(path + '/historico-progresso' + range, token)
  assert.deepEqual(individual.historico, [
    { data: '2024-12-31', previsto: true, frequencia: 'DIARIO', valor: 4, progresso: 40, tipo: 'QUANTITATIVO', metaValor: 10, unidade: 'páginas' },
    { data: '2025-01-01', previsto: true, frequencia: 'DIARIO', valor: 20, progresso: 100, tipo: 'QUANTITATIVO', metaValor: 20, unidade: 'minutos' },
  ])
  assert.deepEqual((await api(path + '/stats', token)).historico, ['2025-01-01'])
  const totals = await api('/habitos/dashboard/historico' + range, token)
  for (const history of [individual, totals]) {
    assert.equal(history.dataConsulta, dataConsulta)
    assert.ok(history.msAteProximoDia > 0)
  }
  assert.deepEqual(totals.historico, [
    { data: '2024-12-31', concluidos: 0, totalHabitos: 1, percentual: 0, comProgresso: 1 },
    { data: '2025-01-01', concluidos: 1, totalHabitos: 1, percentual: 100, comProgresso: 1 },
  ])

  await page.goto(frontend + '/dashboard')
  const card = page.getByRole('article').filter({ hasText: nome })
  await card.getByText('Desde 31/12/2024').waitFor()
  await card.getByTitle('Ver Histórico').click()
  await page.locator('#endDate').waitFor()
  assert.equal(await page.inputValue('#endDate'), dataConsulta)
  await page.fill('#endDate', '2025-01-01')
  await page.getByRole('alert').waitFor()
  await page.fill('#startDate', '2024-12-31')
  await page.getByTitle('2024-12-31: 40%').waitFor()
  assert.equal(await page.getByTitle('2025-01-01: 100%').textContent(), '1')
  assert.deepEqual(await page.locator('.history-calendar-title').allTextContents(), ['dezembro de 2024', 'janeiro de 2025'])
  assert.deepEqual(await page.locator('.history-date-label').allTextContents(), [
    'quarta-feira, 1 de janeiro de 2025', 'terça-feira, 31 de dezembro de 2024',
  ])
  assert.deepEqual(await page.locator('.history-date-progress').allTextContents(), ['100% (20/20 minutos)', '40% (4/10 páginas)'])
  await changePeriod(page, '/historico-progresso')
  await page.goto(frontend + '/rotina')
  await page.fill('#endDate', '2025-01-01')
  await page.fill('#startDate', '2000-01-01')
  await page.getByText('Selecione até 3.660 dias por consulta.').waitFor()
  await page.fill('#startDate', '2024-12-31')
  await page.getByTitle('2025-01-01: 100%').waitFor()
  await page.fill('#startDate', '2024-12-30')
  await page.getByTitle('2024-12-30: sem meta').waitFor()
  assert.equal(await page.locator('.history-stats strong').nth(1).textContent(), '2')
  await page.getByText(/Progresso parcial/).waitFor()
  assert.equal(await page.locator('.history-stats strong').last().textContent(), '50%')
  await page.fill('#startDate', '2024-12-31')
  await page.getByTitle('2025-01-01: 100%').waitFor()
  await changePeriod(page, '/dashboard/historico')
  console.log('Intervalos inválidos e respostas fora de ordem nos dois históricos OK')
  await checkHistoryRollover(page.context(), frontend, id, dataConsulta)
  await api(path, token, undefined, 'DELETE', 204, await revision())
  console.log('Histórico preservado na API, MySQL e Chrome na virada do ano em', await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone))
}
