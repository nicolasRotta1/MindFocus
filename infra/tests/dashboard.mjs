import assert from 'node:assert/strict'

// Simular a véspera no primeiro carregamento sem mudar o relógio das APIs ou os dados do usuário.
export async function checkDashboard(context, frontend) {
  const page = await context.browser().newPage({ storageState: await context.storageState(),
    timezoneId: process.argv.includes('--local') ? 'UTC' : 'America/Sao_Paulo' })
  let release
  const gate = new Promise(resolve => { release = resolve })
  let summaries = 0
  let lists = 0
  let charts = 0
  let today
  const previousDay = date => new Date(Date.parse(date) - 86400000).toISOString().slice(0, 10)
  try {
    const now = Date.now()
    await page.clock.setFixedTime(now)
    await page.route('**/api/habitos/dashboard/usuario', async route => {
      const first = ++summaries === 1
      const response = await route.fetch()
      const summary = await response.json()
      today = summary.dataConsulta
      assert.ok(summary.msAteProximoDia > 0 && summary.msAteProximoDia <= 86400000)
      await route.fulfill({ response, json: first
        ? { ...summary, dataConsulta: previousDay(today), msAteProximoDia: 60000 }
        : summary })
    })
    await page.route('**/api/habitos', async route => {
      const first = ++lists === 1
      const response = await route.fetch()
      const habits = await response.json()
      await route.fulfill({ response, json: first
        ? habits.map(h => ({ ...h, revisao: 'ontem', dataConsulta: previousDay(h.dataConsulta) }))
        : habits })
    })
    await page.route('**/api/habitos/dashboard/historico?*', async route => {
      if (++charts === 1) {
        await gate
        await route.fulfill({ status: 503, json: {} })
      } else {
        await route.continue()
      }
    })
    await page.goto(frontend + '/dashboard')
    const card = page.getByRole('article', { name: 'Caminhar' })
    await page.getByText('Carregando gráfico…').waitFor()
    await card.getByTitle('Editar').click()
    await page.getByRole('dialog').waitFor()
    const name = page.locator('#habit-name')
    await name.fill('Minha caminhada')
    await page.route('**/api/habitos/*', async route => {
      if (route.request().method() !== 'PUT') return route.fallback()
      await gate
      await route.fulfill({ status: 503, json: {} })
    })
    const saving = page.waitForRequest(request => request.method() === 'PUT')
    await page.getByRole('button', { name: 'Salvar alterações' }).click()
    await saving
    assert.ok(await name.isDisabled())
    assert.ok(await page.locator('select[name=frequencia]').isDisabled())
    release()
    await page.getByRole('dialog').getByRole('alert').waitFor()
    assert.ok(await name.isEnabled())
    assert.equal(await name.inputValue(), 'Minha caminhada')
    await page.keyboard.press('Escape')
    await page.getByText('Não foi possível carregar o gráfico.').waitFor()
    await page.getByRole('button', { name: 'Tentar novamente' }).click()
    await page.locator('.bars [role=img]').last().waitFor()
    assert.deepEqual([summaries, lists, charts], [1, 1, 2])

    const visibility = hidden => page.evaluate(value => {
      Object.defineProperty(document, 'hidden', { configurable: true, value })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
    await card.getByTitle('Editar').click()
    await name.fill('Rascunho da véspera')
    await visibility(true)
    await visibility(false)
    await visibility(true)
    await page.clock.setFixedTime(now + 61000)
    assert.deepEqual([summaries, lists, charts], [1, 1, 2])
    const history = page.waitForResponse('**/api/habitos/dashboard/historico?*')
    await visibility(false)
    await page.getByRole('alert').filter({ hasText: 'O dia mudou' }).waitFor()
    assert.ok(await page.getByRole('button', { name: 'Salvar alterações' }).isDisabled())
    await page.getByRole('button', { name: 'Revisar para hoje' }).click()
    assert.equal(await name.inputValue(), 'Rascunho da véspera')
    assert.ok(await name.isEnabled())
    await page.keyboard.press('Escape')
    await card.waitFor()
    assert.equal(new URL((await history).url()).searchParams.get('ate'), today)
    await page.locator('.bars [role=img]').last().waitFor()
    assert.deepEqual([summaries, lists, charts], [2, 2, 3])
    console.log('Gráfico independente e edição preservada após falha e virada do dia OK')
  } finally {
    release()
    await page.close()
  }
}
