import assert from 'node:assert/strict'
import { prepareSessions } from './sessions.mjs'
import { compose, withStack } from './stack.mjs'

const services = ['habito-service', 'notification-service']
const histories = ['flyway_habito_history', 'flyway_notification_history']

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
      assert.deepEqual(versions, table === 'flyway_habito_history' ? ['1', '2', '3', '4', '5'] : ['1'], table)
      result[table] = rows
    }
    return result
  }

  await assert.rejects(db.query(
    "INSERT INTO habitos_concluidos (id, habito_id, date, tipo) VALUES (UUID_TO_BIN(UUID()), NULL, CURDATE(), 'SIM_NAO')"
  ), { code: 'ER_BAD_NULL_ERROR' })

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
