import assert from 'node:assert/strict'

export async function checkCalendar(page, frontend, database, api, token) {
  const nome = 'Estudar'
  const { id, dataConsulta } = await api('/habitos', token, {
    nome, tipo: 'QUANTITATIVO', metaValor: 10, unidade: 'páginas',
  })
  const path = '/habitos/' + id

  // No MySQL descartável, deslocar apenas as datas para simular dois dias já encerrados.
  await database.execute("UPDATE mindfocus_test.habitos SET criado_em = '2024-12-31 23:59:59' WHERE id = UUID_TO_BIN(?)", [id])
  async function saveDay(day, value) {
    const saved = await api(path + '/concluir?valor=' + value, token, {})
    await database.execute('UPDATE mindfocus_test.habitos_concluidos SET date = ? WHERE id = UUID_TO_BIN(?)',
      [day, saved.conclusaoId])
  }
  await saveDay('2024-12-31', 4)
  await api(path, token, { nome, metaValor: 20, unidade: 'minutos' }, 'PUT')
  await saveDay('2025-01-01', 20)
  const pending = await api(path, token)
  assert.equal(pending.status, 'PENDENTE')
  assert.equal(pending.progresso, 0)
  assert.equal(pending.valorHoje, undefined)
  await api(path, token, { nome, tipo: 'SIM_NAO' }, 'PUT')
  const range = '?de=2024-12-31&ate=2025-01-01'
  const { historico } = await api(path + '/historico-progresso' + range, token)
  assert.deepEqual(historico, [
    { data: '2024-12-31', valor: 4, progresso: 40, tipo: 'QUANTITATIVO', metaValor: 10, unidade: 'páginas' },
    { data: '2025-01-01', valor: 20, progresso: 100, tipo: 'QUANTITATIVO', metaValor: 20, unidade: 'minutos' },
  ])
  assert.deepEqual((await api(path + '/stats', token)).historico, ['2025-01-01'])
  const totals = await api('/habitos/dashboard/historico' + range, token)
  assert.deepEqual(totals.historico.map(d => d.concluidos), [0, 1])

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
  await api(path, token, undefined, 'DELETE', 204)
  console.log('Histórico preservado na API, MySQL e Chrome na virada do ano em', await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone))
}
