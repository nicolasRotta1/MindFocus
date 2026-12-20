import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { chromium } from 'playwright'
import { withStack } from './stack.mjs'

async function rehearse(page, frontend, width) {
  const email = 'demo-' + width + '@example.test'
  const password = randomUUID()
  const button = name => page.getByRole('button', { name, exact: true })
  const fits = async () => {
    await page.evaluate(() => document.fonts.ready)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'Rolagem horizontal em ' + new URL(page.url()).pathname + ' com ' + width + 'px')
  }
  await page.goto(frontend)
  await page.getByRole('heading', { level: 1 }).waitFor()
  await fits()
  await button('Adicionar uma página').click()
  await page.getByText('5 de 10 páginas').waitFor()
  await page.getByRole('link', { name: 'Começar agora' }).click()
  await page.fill('#fullName', 'Marina')
  await fits()
  for (const signup of [true, false]) {
    await page.waitForURL(signup ? '**/cadastro' : '**/login')
    await page.fill('#identifier', email)
    await page.fill('#password', password)
    if (signup) await page.fill('#confirmPassword', password)
    await fits()
    await page.click('button[type=submit]')
  }

  const add = button('Adicionar hábito')
  await page.getByText('Criar meu primeiro hábito').waitFor()
  await fits()
  await add.focus()
  await page.keyboard.press('Enter')
  const focused = locator => locator.evaluate(element => element === document.activeElement)
  await page.locator('#habit-name').waitFor()
  assert.ok(await focused(page.locator('#habit-name')))
  await page.keyboard.press('Shift+Tab')
  assert.ok(await focused(button('Fechar')))
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.ok(await focused(add))

  await add.click()
  await page.fill('#habit-name', 'Ler')
  await page.keyboard.press('Tab')
  await page.keyboard.press('ArrowRight')
  await page.fill('#habit-meta', '10')
  await page.fill('#habit-unidade', 'páginas')
  await fits()
  await button('Salvar hábito').click()
  const card = page.getByRole('article').filter({ hasText: 'Ler' })
  const record = async (action, value) => {
    await card.getByRole('button', { name: action }).click()
    await card.getByRole('spinbutton').fill(String(value))
    await fits()
    await button('Confirmar').click()
    await card.getByText(value * 10 + '%', { exact: true }).waitFor()
    await fits()
  }
  await record('Registrar progresso', 4)
  await card.getByTitle('Editar').click()
  await page.fill('#habit-name', 'Ler antes de dormir')
  await button('Salvar alterações').click()
  await card.getByText('Ler antes de dormir').waitFor()
  await card.getByText('40%', { exact: true }).waitFor()
  await record('Corrigir progresso', 10)

  await button('Filtros').click()
  const filter = name => page.getByRole('combobox', { name })
  await filter('Tipo').selectOption('QUANTITATIVO')
  await filter('Frequência').selectOption('DIARIO')
  await filter('Status').selectOption('PENDENTE')
  await page.getByText('Nenhum hábito corresponde aos filtros.').waitFor()
  await fits()
  await filter('Status').selectOption('CONCLUIDO')
  await card.getByTitle('Ver Histórico').click()
  await page.waitForURL('**/history')
  const result = page.getByText('100% (10/10 páginas)')
  await result.waitFor()
  const reload = await page.reload()
  assert.equal(reload.status(), 200)
  assert.match(reload.headers().server, /nginx/i)
  await result.waitFor()
  await fits()
  await page.getByRole('link', { name: 'Rotina' }).click()
  await page.locator('.history-day').first().waitFor()
  assert.equal(await page.locator('.history-stats strong').last().textContent(), '100%')
  assert.equal(await page.locator('.history-date-item').count(), 1)
  await fits()
  await page.getByRole('link', { name: 'Hoje' }).click()
  const bell = button('Notificações')
  await bell.getByText('2', { exact: true }).waitFor()
  await bell.click()
  await button('Marcar como lida').first().click()
  await bell.getByText('1', { exact: true }).waitFor()
  await fits()
  await page.keyboard.press('Escape')
  assert.ok(await focused(bell))
  await button('Perfil').click()
  await page.getByText(email).waitFor()
  await fits()
  await button('Sair').click()
  await page.waitForURL('**/login')
  await page.goto(frontend + '/rotina')
  await page.waitForURL('**/login')
  console.log('Ensaio OK em', width, 'px. Teclado, 4/10, edição, 10/10, filtros, recarga no Nginx, rotina, leitura e saída.')
}

await withStack(async (frontend, database) => {
  const [rows] = await database.query('SELECT COUNT(*) AS total FROM mindfocus_test.usuarios')
  assert.equal(rows[0].total, 0)
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
  try {
    for (const width of [1280, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 844 }, locale: 'pt-BR' })
      await rehearse(page, frontend, width)
      await page.close()
    }
  } finally {
    await browser.close()
  }
})
