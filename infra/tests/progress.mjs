import assert from 'node:assert/strict'

async function stored(database, id) {
  const [rows] = await database.execute(
    'SELECT BIN_TO_UUID(c.id) AS id, c.valor, h.progresso, h.status, h.concluido + 0 AS concluido ' +
    'FROM mindfocus_test.habitos h LEFT JOIN mindfocus_test.habitos_concluidos c ON c.habito_id = h.id ' +
    'WHERE h.id = UUID_TO_BIN(?)', [id])
  assert.equal(rows.length, 1)
  return rows[0]
}

export async function checkDailyProgress(database, api, token) {
  const { id } = await api('/habitos', token, { nome: 'Água', tipo: 'QUANTITATIVO', metaValor: 10 })
  const path = '/habitos/' + id
  const revision = async () => (await api(path, token)).revisao
  const post = async valor => api(path + '/concluir?valor=' + valor, token, {}, 'POST', 200, await revision())
  const original = await revision()
  for (const suffix of ['', '?valor=-1', '?valor=NaN', '?valor=Infinity']) {
    await api(path + '/concluir' + suffix, token, {}, 'POST', 400, original)
  }
  assert.equal((await stored(database, id)).id, null)
  const race = async (routes, tag) => {
    const results = await Promise.all(routes.map(route => api(path + route, token, {}, 'POST', [200, 412], tag)))
    assert.equal(results.filter(r => r.status === 412).length, 1)
    return results.find(r => !r.status)
  }
  const first = await race(['/concluir?valor=4', '/concluir?valor=8'], original)
  assert.ok(first.conclusaoId)
  assert.equal((await stored(database, id)).valor, first.valor)
  assert.equal((await post(4)).conclusaoId, first.conclusaoId)
  const date = first.data
  const range = '?de=' + date + '&ate=' + date

  async function check(valor, progresso, concluido) {
    const count = Number(concluido)
    const status = concluido ? 'CONCLUIDO' : 'PENDENTE'
    const dates = concluido ? [date] : []
    const habit = await api(path, token)
    assert.equal(habit.valorHoje, valor)
    assert.equal(habit.progresso, progresso)
    assert.equal(habit.concluido, concluido)
    assert.equal(habit.status, status)
    assert.equal(habit.streakAtual, count)
    assert.deepEqual(await stored(database, id), {
      id: valor == null ? null : first.conclusaoId, valor: valor ?? null, progresso, status, concluido: count,
    })
    for (const filter of ['status=' + status, 'concluido=' + concluido]) {
      const list = await api('/habitos?tipo=QUANTITATIVO&' + filter, token)
      assert.deepEqual(list, [habit])
    }
    assert.equal((await api(path + '/concluido-hoje', token)).concluidoHoje, concluido)
    const stats = await api(path + '/stats', token)
    assert.equal(stats.streakAtual, count)
    assert.equal(stats.totalConclusoes, count)
    assert.equal(stats.concluidasEsteMes, count)
    assert.deepEqual(stats.historico, dates)
    assert.deepEqual((await api(path + '/historico' + range, token)).datasConcluidas, dates)
    const summary = await api('/habitos/dashboard/usuario', token)
    assert.equal(summary.concluidosHoje, count)
    assert.equal(summary.concluidosSemana, count)
    assert.equal(summary.streakAtual, count)
    assert.equal(summary.percentualHoje, count * 50)
    const history = await api('/habitos/dashboard/historico' + range, token)
    assert.deepEqual(history.historico, [{ data: date, concluidos: count, totalHabitos: 2, percentual: count * 50, comProgresso: Number(valor > 0) }])
  }

  await check(4, 40, false)
  const completed = await post(10)
  assert.deepEqual(await post(10), completed)
  await check(10, 100, true)
  await api(path, token, { nome: 'Beber água' }, 'PUT', 200, await revision())
  await check(10, 100, true)
  await post(4)
  await check(4, 40, false)
  await post(9.99)
  await check(9.99, 99, false)
  await post(0)
  await check(0, 0, false)
  await race(['/desconcluir', '/desconcluir'], await revision())
  await check(undefined, 0, false)
  console.log('Registro diário: concorrência, correção, filtros, totais, sequência e desfazer repetido OK')
}

export async function checkCorrection(page, database, api, token) {
  const { id } = await api('/habitos', token, {
    nome: 'Copos de água', tipo: 'QUANTITATIVO', metaValor: 3, unidade: 'copos',
  })
  const path = '/habitos/' + id
  await page.reload()
  const card = page.getByRole('article').filter({ hasText: 'Copos de água' })
  const requests = []
  const track = request => {
    const url = new URL(request.url())
    if (request.method() === 'POST' && url.pathname.startsWith('/api' + path + '/')) requests.push(url.pathname)
  }
  page.on('request', track)
  const save = async (value, first = false) => {
    await card.getByRole('button', { name: first ? 'Registrar Progresso' : 'Corrigir progresso' }).click()
    await card.getByRole('spinbutton').fill(String(value))
    const response = page.waitForResponse(r => r.request().method() === 'POST' &&
      new URL(r.url()).pathname === '/api' + path + '/concluir')
    await card.getByRole('button', { name: 'Confirmar' }).dblclick()
    const result = await response
    if (result.ok()) await card.getByRole('button', { name: 'Corrigir progresso' }).waitFor()
    assert.deepEqual(requests.splice(0), ['/api' + path + '/concluir'])
    return result
  }

  assert.equal((await save(3, true)).status(), 200)
  assert.equal((await save(1)).status(), 200)
  const before = await stored(database, id)
  assert.equal(before.valor, 1)
  assert.equal(before.progresso, 33)
  // Falhar na gravação do registro diário deve reverter também a atualização da tabela de hábitos.
  await database.query(`CREATE TRIGGER mindfocus_test.falha_progresso BEFORE UPDATE ON mindfocus_test.habitos_concluidos
    FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Falha simulada no registro diário'`)
  try {
    assert.ok(!(await save(3)).ok())
    await page.getByRole('alert').waitFor()
    await card.locator('input[name=valor]:enabled').waitFor()
    assert.equal(await card.getByRole('spinbutton').inputValue(), '3')
  } finally {
    await database.query('DROP TRIGGER mindfocus_test.falha_progresso')
    page.off('request', track)
  }
  await page.reload()
  assert.equal(await card.locator('.mf-quant-value').innerText(), '1 copos')
  assert.equal(await card.locator('.mf-quant-percent').innerText(), '33%')
  assert.deepEqual(await stored(database, id), before)
  await card.getByRole('button', { name: 'Desregistrar' }).click()
  await card.getByRole('button', { name: 'Registrar Progresso' }).waitFor()
  assert.equal((await stored(database, id)).id, null)
  await api(path, token, undefined, 'DELETE', 204, (await api(path, token)).revisao)
  console.log('Chrome: um POST por clique duplo, correção para 1/3, rollback no MySQL e recarga OK')
}

export async function checkChanges(page, database, api, token, habit) {
  const path = '/habitos/' + habit.id
  const read = () => api(path, token)
  const discard = path + '?descartarRegistroHoje=true'
  const edit = { nome: habit.nome, tipo: 'SIM_NAO' }
  const hours = { nome: habit.nome, tipo: 'QUANTITATIVO', unidade: 'horas', metaValor: 3 }
  const minutes = { ...hours, unidade: 'minutos', metaValor: 180 }
  for (const change of [edit, hours, { nome: habit.nome, unidade: '' }]) {
    await api(path, token, change, 'PUT', 409, habit.revisao)
    assert.deepEqual(await read(), habit)
  }
  // O cartão mantém a revisão que originou o rascunho, mesmo se outro cliente salvar.
  await page.reload()
  const card = page.getByRole('article', { name: habit.nome })
  const button = name => card.getByRole('button', { name, exact: true })
  const save = page.getByRole('button', { name: 'Salvar alterações' })
  const consent = page.getByRole('checkbox', { name: /Remover o registro da semana/ })
  await button('Corrigir progresso').click()
  await card.getByRole('spinbutton', { name: /Total da semana/ }).fill('6')
  await card.getByTitle('Editar').click()
  await page.getByRole('radio', { name: 'Sim ou não' }).check()
  await save.click()
  assert.ok(await consent.evaluate(input => !input.validity.valid))
  assert.deepEqual(await read(), habit)
  await consent.check()
  await save.click()
  await button('Concluir').waitFor()
  assert.equal(await card.getByRole('spinbutton').count(), 0)
  const simple = await read()
  assert.equal(simple.registradoHoje, false)
  assert.equal(simple.metaValor, undefined)
  assert.equal(simple.unidade, undefined)
  assert.equal(simple.concluido, false)
  const range = '?de=' + habit.dataConsulta + '&ate=' + habit.dataConsulta
  assert.deepEqual((await api(path + '/historico-progresso' + range, token)).historico,
    [{ data: habit.dataConsulta, previsto: true, frequencia: 'SEMANAL', progresso: 0 }])

  await api(path + '/concluir', token, {}, 'POST', 200, simple.revisao)
  const done = await read()
  await api(path, token, hours, 'PUT', 409, done.revisao)
  await api(discard, token, hours, 'PUT', 412, simple.revisao)
  assert.deepEqual(await read(), done)
  const empty = await api(discard, token, hours, 'PUT', 200, done.revisao)
  assert.equal(empty.registradoHoje, false)
  assert.equal(empty.valorHoje, undefined)
  assert.equal(empty.progresso, 0)
  await page.reload()
  await button('Registrar progresso').click()
  await card.getByRole('spinbutton').fill('2')
  await api(path, token, minutes, 'PUT', 200, empty.revisao)
  const changed = await read()
  await button('Confirmar').click()
  await page.getByRole('alert').filter({ hasText: 'O hábito ou o dia mudou' }).waitFor()
  await card.getByText('/ 180 minutos').waitFor()
  await card.getByText(/rascunho anterior era 2 horas/).waitFor()
  assert.equal(await button('Confirmar').count(), 0)
  assert.deepEqual(await read(), changed)
  await api(path + '/desconcluir', token, {}, 'POST', 412, empty.revisao)
  await api(path, token, undefined, 'DELETE', 412, empty.revisao)

  // Uma confirmação de descarte não pode apagar uma correção feita depois que o modal abriu.
  await api(path + '/concluir?valor=0', token, {}, 'POST', 200, changed.revisao)
  const zero = await read()
  await page.reload()
  await card.getByTitle('Editar').click()
  await page.fill('#habit-unidade', 'horas')
  await consent.check()
  await api(path + '/concluir?valor=15', token, {}, 'POST', 200, zero.revisao)
  await save.click()
  await card.getByText('15 minutos', { exact: true }).waitFor()
  assert.equal((await read()).valorHoje, 15)
  await card.getByTitle('Editar').click()
  await page.fill('#habit-unidade', 'horas')
  await page.fill('#habit-meta', '0.25')
  await consent.check()
  await save.click()
  await card.getByText('/ 0.25 horas').waitFor()
  await button('Registrar progresso').waitFor()
  await card.getByTitle('Editar').click()
  await page.fill('#habit-meta', '0.01')
  assert.equal(await consent.count(), 0)
  await save.click()
  await card.getByText('/ 0.01 horas').waitFor()
  const final = await read()
  assert.equal(final.registradoHoje, false)
  assert.equal(final.valorHoje, undefined)
  const first = await api(path + '/concluir?valor=0.01', token, {}, 'POST', 200, final.revisao)
  await page.reload()
  await card.getByText('1 semana seguida').waitFor()
  await card.getByTitle('Editar').click()
  await page.getByRole('combobox', { name: 'Frequência' }).selectOption('MENSAL')
  await page.getByText(/Reinicia no dia 1/).waitFor()
  await save.click()
  await card.getByText('1 mês seguido').waitFor()
  await button('Corrigir progresso').click()
  const total = card.getByRole('spinbutton', { name: /Total do mês/ })
  assert.equal(await total.inputValue(), '0.01')
  await total.fill('0.02')
  await button('Confirmar').click()
  await card.getByText('0.02 horas', { exact: true }).waitFor()
  const monthly = await read()
  const today = monthly.dataConsulta
  assert.equal(monthly.valorHoje, 0.02)
  assert.equal(monthly.inicioPeriodo, today)
  assert.equal(monthly.fimPeriodo, new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0))
    .toISOString().slice(0, 10))
  const [rows] = await database.execute(
    "SELECT BIN_TO_UUID(id) AS id, DATE_FORMAT(date, '%Y-%m-%d') AS fim, valor " +
    'FROM mindfocus_test.habitos_concluidos WHERE habito_id = UUID_TO_BIN(?)', [habit.id])
  assert.deepEqual(rows, [{ id: first.conclusaoId, fim: monthly.fimPeriodo, valor: 0.02 }])
  assert.deepEqual((await api(path + '/stats', token)).historico, [today])
  assert.deepEqual((await api(path + '/historico-progresso' + range, token)).historico,
    [{ data: today, previsto: true, frequencia: 'MENSAL', progresso: 100, valor: 0.02,
      tipo: 'QUANTITATIVO', metaValor: 0.01, unidade: 'horas' }])
  await api(path, token, undefined, 'DELETE', 204, monthly.revisao)
  console.log('Trocas de unidade e tipo, descarte explícito, metas decimais e conflitos de revisão OK')
}
