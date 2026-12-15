import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { brokerClient } from './stack.mjs'

async function waitFor(label, check) {
  const end = Date.now() + 30000
  do {
    const result = await check()
    if (result) return result
    await delay(250)
  } while (Date.now() < end)
  assert.fail('Tempo excedido em ' + label)
}

export async function checkRecovery(db) {
  const broker = brokerClient()
  const inspect = async (queue, count) => {
    const messages = await broker('queues/%2F/' + queue + '/get', {
      count, ackmode: 'ack_requeue_true', encoding: 'auto', truncate: 100000,
    })
    return messages.map(message => JSON.parse(message.payload))
  }
  async function publish(event) {
    const result = await broker('exchanges/%2F/mindfocus.event.exchange/publish', {
      properties: { content_type: 'application/json', delivery_mode: 2 },
      routing_key: 'habito.criado', payload: JSON.stringify(event), payload_encoding: 'string',
    })
    assert.ok(result.routed)
  }

  // Usar uma cópia produzida pelo serviço real no broker isolado.
  const [original] = await inspect('mindfocus.notification.queue', 1)
  assert.equal(original.versao, 1)
  assert.match(original.eventoId, /^[a-f0-9-]{36}$/)
  const make = nome => ({ ...original, nome, eventoId: randomUUID(), habitoId: randomUUID() })
  const temporary = make('Falha transitoria')
  const permanent = make('Falha persistente')
  const invalid = { ...make('Versao desconhecida'), versao: 42 }
  const legacy = make('Formato antigo')
  delete legacy.versao
  delete legacy.eventoId

  await db.query('USE mindfocus_test')
  async function count(event) {
    const [[row]] = await db.execute('SELECT COUNT(*) n FROM notificacoes WHERE mensagem LIKE ?',
      ['%' + event.nome + '%'])
    return row.n
  }
  const [read] = await db.execute('UPDATE notificacoes SET lida = 1 WHERE id = UUID_TO_BIN(?)', [original.eventoId])
  assert.equal(read.affectedRows, 1)
  await publish(original)
  await publish(legacy)
  await publish(legacy)
  await waitFor('evento legado', () => count(legacy))

  // O contador de teste precisa sobreviver ao rollback da transação InnoDB.
  await db.query('CREATE TABLE tentativas (id BINARY(16) PRIMARY KEY, total INT) ENGINE=MEMORY')
  try {
    await db.query(`CREATE TRIGGER falha_ensaio BEFORE INSERT ON notificacoes FOR EACH ROW
      BEGIN
        DECLARE tentativa INT;
        INSERT INTO tentativas VALUES (NEW.id, 1) ON DUPLICATE KEY UPDATE total = total + 1;
        SELECT total INTO tentativa FROM tentativas WHERE id = NEW.id;
        IF (NEW.id = UUID_TO_BIN('${temporary.eventoId}') AND tentativa = 1)
          OR NEW.id = UUID_TO_BIN('${permanent.eventoId}') THEN
          SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Falha simulada';
        END IF;
      END`)
    await publish(temporary)
    await publish(permanent)
    await publish(invalid)
    await waitFor('nova tentativa', () => count(temporary))
    const errors = await waitFor('fila de erros', async () => {
      const events = await inspect('habito.criado.listener.queue.errors', 10)
      return events.length >= 2 && events
    })
    assert.deepEqual(errors.map(e => e.eventoId).sort(), [permanent.eventoId, invalid.eventoId].sort())
    const [attempts] = await db.query('SELECT BIN_TO_UUID(id) id, total FROM tentativas')
    const byId = Object.fromEntries(attempts.map(row => [row.id, row.total]))
    assert.equal(byId[temporary.eventoId], 2)
    assert.equal(byId[permanent.eventoId], 3)
    assert.equal(await count(permanent), 0)
    assert.equal(await count(invalid), 0)
    assert.equal(await count(temporary), 1)
    assert.equal(await count(legacy), 1)
    const [[row]] = await db.execute('SELECT lida + 0 AS lida FROM notificacoes WHERE id = UUID_TO_BIN(?)',
      [original.eventoId])
    assert.equal(row.lida, 1)
    const [[copies]] = await db.execute(
      'SELECT COUNT(*) n FROM notificacoes WHERE usuario_id = UUID_TO_BIN(?) AND mensagem LIKE ?',
      [original.usuarioId, '%' + original.nome + '%'])
    assert.equal(copies.n, 1)
    await db.query('DROP TRIGGER falha_ensaio')
    await publish(errors.find(e => e.eventoId === permanent.eventoId))
    await waitFor('reprocessamento', () => count(permanent))
    assert.equal(await count(permanent), 1)
  } finally {
    await db.query('DROP TRIGGER IF EXISTS falha_ensaio')
    await db.query('DROP TABLE tentativas')
  }
  console.log('Notificações OK. Reentrega, legado, falha transitória, fila de erros e reprocessamento.')
}
