import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { prepareSessions } from './sessions.mjs'
import { compose, withStack } from './stack.mjs'

const services = ['habito-service', 'notification-service']
const histories = ['flyway_habito_history', 'flyway_notification_history']

// Reusar o MySQL descartável em um segundo schema, isolado das duas APIs.
async function checkPreviousRecords(db) {
  await db.query('CREATE DATABASE antes_da_v5')
  await db.query('USE antes_da_v5')
  async function apply(name) {
    const path = new URL('../../Back-end/habito-service/src/main/resources/db/migration/' + name + '.sql', import.meta.url)
    const sql = await readFile(path, 'utf8')
    for (const statement of sql.split(';')) {
      if (statement.trim()) await db.query(statement)
    }
  }
  for (const name of ['V1__initial', 'V2__configuracao_diaria', 'V3__revisao_habito', 'V4__sessoes']) {
    await apply(name)
  }
  await db.query("INSERT INTO usuarios (id, nome, senha) VALUES (UUID_TO_BIN(UUID()), 'Teste', 'inativa')")
  for (const freq of ['DIARIO', 'SEMANAL', 'MENSAL']) {
    await db.execute(`INSERT INTO habitos (id, nome, usuario_id, criado_em, frequencia, tipo, meta_valor,
        progresso, status, concluido)
      SELECT UUID_TO_BIN(UUID()), ?, id, '2024-02-01', ?, 'QUANTITATIVO', 10, 40, 'PENDENTE', 0 FROM usuarios`,
    [freq, freq])
  }
  for (const [day, value] of [['2024-02-02', 10], ['2024-02-27', 4]]) {
    await db.execute(`INSERT INTO habitos_concluidos (id, habito_id, date, tipo, meta_valor, valor)
      SELECT UUID_TO_BIN(UUID()), id, ?, tipo, meta_valor, ? FROM habitos`, [day, value])
  }
  await apply('V5__frequencias')
  const [records] = await db.query(`SELECT h.nome, CAST(c.date AS CHAR) AS dia, c.valor
    FROM habitos h JOIN habitos_concluidos c ON h.id = c.habito_id ORDER BY h.nome, c.date`)
  assert.deepEqual(records, Object.entries({ DIARIO: '2024-02-27', MENSAL: '2024-02-29', SEMANAL: '2024-03-03' })
    .flatMap(([nome, dia]) => [{ nome, dia: '2024-02-02', valor: 10 }, { nome, dia, valor: 4 }]))
  const [previous] = await db.query(`SELECT h.nome FROM frequencias_anteriores f JOIN habitos h ON f.habito_id = h.id
    WHERE f.frequencia = 'DIARIO' AND f.inicio = '2024-02-01' AND h.frequencia_desde = '2024-02-27' ORDER BY h.nome`)
  assert.deepEqual(previous, [{ nome: 'MENSAL' }, { nome: 'SEMANAL' }])
  console.log('V5 preservou registros diários e moveu só o último total semanal e mensal para o fechamento.')

  await db.query("UPDATE habitos SET status = 'ATRASADO', concluido = (nome = 'MENSAL') WHERE nome <> 'DIARIO'")
  await apply('V6__status_habito')
  const [states] = await db.query('SELECT nome, status FROM habitos ORDER BY nome')
  assert.deepEqual(states, [
    { nome: 'DIARIO', status: 'PENDENTE' },
    { nome: 'MENSAL', status: 'CONCLUIDO' },
    { nome: 'SEMANAL', status: 'PENDENTE' },
  ])
  const [[column]] = await db.query("SHOW COLUMNS FROM habitos LIKE 'status'")
  assert.equal(column.Type, "enum('CONCLUIDO','PENDENTE')")
  console.log('V6 converteu o status antigo conforme a conclusão de cada hábito.')
}

await withStack(async (_, db) => {
  await db.query('USE mindfocus_test')
  const [tables] = await db.query('SHOW TABLES')
  const names = tables.map(row => Object.values(row)[0])
  for (const table of ['usuarios', 'sessoes', 'habitos', 'frequencias_anteriores', 'habitos_concluidos', 'notificacoes', ...histories]) {
    assert.ok(names.includes(table), 'Tabela ausente: ' + table)
  }

  async function migrations() {
    const result = {}
    for (const table of histories) {
      const [rows] = await db.query('SELECT * FROM ?? ORDER BY installed_rank', [table])
      assert.ok(rows.every(row => Number(row.success) === 1), 'Falha em ' + table)
      const versions = rows.filter(row => row.type === 'SQL').map(row => row.version)
      assert.deepEqual(versions, table === 'flyway_habito_history' ? ['1', '2', '3', '4', '5', '6'] : ['1'], table)
      result[table] = rows
    }
    return result
  }

  await assert.rejects(db.query(
    "INSERT INTO habitos_concluidos (id, habito_id, date, tipo) VALUES (UUID_TO_BIN(UUID()), NULL, CURDATE(), 'SIM_NAO')"
  ), { code: 'ER_BAD_NULL_ERROR' })

  await checkPreviousRecords(db)
  await db.query('USE mindfocus_test')
  const before = await migrations()
  const checkSessions = await prepareSessions()
  await checkSessions()
  compose('stop', ...services)
  compose('up', '--wait', '--wait-timeout', '180', ...services)
  assert.deepEqual(await migrations(), before)
  await checkSessions()
  console.log('Sessões e logout nas duas APIs preservados após reinício.')
  console.log('Flyway OK. Banco vazio inicializado e históricos preservados após reiniciar os serviços.')
}, services)
