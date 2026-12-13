import assert from 'node:assert/strict'

// O observador usa performance_schema. O filtro exclui o SELECT 1 do healthcheck.
async function selectCount(database) {
  const [rows] = await database.query(
    "SELECT SUM(COUNT_STAR) AS total FROM events_statements_summary_by_digest " +
    "WHERE SCHEMA_NAME = 'mindfocus_test' AND DIGEST_TEXT LIKE 'SELECT % FROM %'"
  )
  return Number(rows[0].total)
}

export async function measure(page, database, scenario, action) {
  const rows = {}
  const pattern = '**/api/**'
  let pending = Promise.resolve()

  // Serializar as leituras para atribuir o delta do MySQL a uma única chamada.
  await page.route(pattern, route => {
    pending = pending.then(async () => {
      const request = route.request()
      assert.equal(request.method(), 'GET')
      const path = new URL(request.url()).pathname.replace(/[a-f0-9-]{36}/g, '{id}')
      const before = await selectCount(database)
      const response = await route.fetch()
      const queries = await selectCount(database) - before
      assert.ok(response.ok(), path + ' retornou HTTP ' + response.status())
      const row = rows[path] ??= { chamadas: 0, selects: 0, bytes: 0 }
      row.chamadas++
      row.selects += queries
      row.bytes += (await response.body()).length
      await route.fulfill({ response })
    })
    return pending
  })
  try {
    await action()
    await page.waitForLoadState('networkidle')
    await pending
    assert.ok(Object.values(rows).some(row => row.selects > 0), 'Contador SQL sem leituras')
    const total = { chamadas: 0, selects: 0, bytes: 0 }
    for (const row of Object.values(rows)) {
      total.chamadas += row.chamadas
      total.selects += row.selects
      total.bytes += row.bytes
      row.selectsPorChamada = row.selects / row.chamadas
    }
    console.log(scenario)
    console.table({ ...rows, total })
    return rows
  } finally {
    await page.unroute(pattern)
  }
}
