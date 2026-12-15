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
  const post = valor => api(path + '/concluir?valor=' + valor, token, {})
  const undo = () => api(path + '/desconcluir', token, {})
  for (const suffix of ['', '?valor=-1', '?valor=NaN', '?valor=Infinity']) {
    await api(path + '/concluir' + suffix, token, {}, 'POST', 400)
  }
  assert.equal((await stored(database, id)).id, null)
  const [first, repeated] = await Promise.all([post(4), post(4)])
  assert.ok(first.conclusaoId)
  assert.deepEqual(repeated, first)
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
    assert.deepEqual(history.historico, [{ data: date, concluidos: count, totalHabitos: 2, percentual: count * 50 }])
  }

  await check(4, 40, false)
  const completed = await post(10)
  assert.deepEqual(await post(10), completed)
  await check(10, 100, true)
  await api(path, token, { nome: 'Beber água' }, 'PUT')
  await check(10, 100, true)
  await post(4)
  await check(4, 40, false)
  await post(9.99)
  await check(9.99, 99, false)
  await post(0)
  await check(0, 0, false)
  await Promise.all([undo(), undo()])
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
    await card.getByRole('button', { name: 'Corrigir progresso' }).waitFor()
    assert.deepEqual(requests.splice(0), ['/api' + path + '/concluir'])
    return response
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
  await api(path, token, undefined, 'DELETE', 204)
  console.log('Chrome: um POST por clique duplo, correção para 1/3, rollback no MySQL e recarga OK')
}
