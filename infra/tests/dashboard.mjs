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
        ? habits.map(h => ({ ...h, nome: 'Cartão de ontem', dataConsulta: previousDay(h.dataConsulta) }))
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
    const card = page.getByRole('article', { name: 'Cartão de ontem' })
    await page.getByText('Carregando gráfico…').waitFor()
    await card.getByTitle('Editar').click()
    await page.getByRole('dialog').waitFor()
    await page.keyboard.press('Escape')
    release()
    await page.getByText('Não foi possível carregar o gráfico.').waitFor()
    await page.getByRole('button', { name: 'Tentar novamente' }).click()
    await page.locator('.bars [role=img]').last().waitFor()
    assert.deepEqual([summaries, lists, charts], [1, 1, 2])

    const visibility = hidden => page.evaluate(value => {
      Object.defineProperty(document, 'hidden', { configurable: true, value })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
    await visibility(true)
    await visibility(false)
    await visibility(true)
    await page.clock.setFixedTime(now + 61000)
    assert.deepEqual([summaries, lists, charts], [1, 1, 2])
    const history = page.waitForResponse('**/api/habitos/dashboard/historico?*')
    await visibility(false)
    await page.getByRole('article', { name: 'Caminhar' }).waitFor()
    assert.equal(new URL((await history).url()).searchParams.get('ate'), today)
    await page.locator('.bars [role=img]').last().waitFor()
    assert.deepEqual([summaries, lists, charts], [2, 2, 3])
    assert.equal(await card.count(), 0)
    console.log('Cartões disponíveis com gráfico lento, nova tentativa isolada e virada ao retomar a aba OK')
  } finally {
    release()
    await page.close()
  }
}
