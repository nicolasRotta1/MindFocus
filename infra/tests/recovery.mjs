import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { brokerClient, compose } from './stack.mjs'

async function waitFor(label, check) {
  const end = Date.now() + 30000
  do {
    const result = await check()
    if (result) return result
    await delay(250)
  } while (Date.now() < end)
  assert.fail('Tempo excedido em ' + label)
}

const delivery = 'habito.criado.listener.queue'
const errorsQueue = delivery + '.errors'

async function inspect(broker, queue, count) {
  const messages = await broker('queues/%2F/' + queue + '/get', {
    count, ackmode: 'ack_requeue_true', encoding: 'auto', truncate: 100000,
  })
  return messages.map(message => JSON.parse(message.payload))
}

// Sem o consumidor, a própria fila de entrega permite conferir o contrato do produtor.
export async function checkNotifications(api, token) {
  const broker = brokerClient()
  const { usuarioId } = await api('/habitos/dashboard/usuario', token)
  const list = () => api('/notifications', token)
  const unread = () => api('/notifications/unread/count', token)
  assert.deepEqual(await list(), [])
  assert.equal(await unread(), 0)
  compose('stop', 'notification-service')
  const created = 'Alongamento'
  const updated = 'Respirar'
  const { id, revisao } = await api('/habitos', token, { nome: created })
  const path = '/habitos/' + id
  const edited = await api(path, token, { nome: updated }, 'PUT', 200, revisao)
  await api(path + '/concluir', token, {}, 'POST', 200, edited.revisao)
  const done = await api(path, token)
  assert.equal(done.concluido, true)
  await api(path, token, undefined, 'DELETE', 204, done.revisao)
  assert.deepEqual(await api('/habitos', token), [])

  const queues = await broker('queues/%2F')
  assert.deepEqual(queues.map(q => q.name).sort(), [delivery, errorsQueue])
  assert.ok(queues.every(q => q.durable))
  const events = await inspect(broker, delivery, 10)
  assert.deepEqual(events.map(e => e.evento).sort(), ['ATUALIZADO', 'CRIADO', 'DELETADO'])
  assert.equal(new Set(events.map(e => e.eventoId)).size, 3)
  for (const event of events) {
    assert.equal(event.versao, 1)
    assert.equal(Object.hasOwn(event, 'userEmail'), false)
    assert.match(event.eventoId, /^[a-f0-9-]{36}$/)
    assert.equal(event.usuarioId, usuarioId)
    assert.equal(event.habitoId, id)
    assert.equal(event.nome, event.evento === 'CRIADO' ? created : updated)
    assert.ok(event.timestamp)
  }

  const start = Date.now()
  compose('up', '-d', '--no-deps', '--wait', '--wait-timeout', '180', 'notification-service')
  await waitFor('três notificações após reinício', async () => (await unread()) === 3)
  const items = await list()
  assert.equal(items.length, 3)
  for (const event of events) {
    const item = items.find(n => n.id === event.eventoId)
    assert.equal(item.usuarioId, usuarioId)
    assert.equal(item.tipo, event.evento)
    assert.match(item.criadaEm, /Z$/)
    const createdAt = Date.parse(item.criadaEm)
    assert.ok(createdAt >= start - 5000 && createdAt <= Date.now() + 5000, 'Horário de criação fora da janela de entrega')
    assert.equal(item.lida, false)
    assert.ok(item.mensagem.includes(event.nome))
    assert.ok(!item.mensagem.includes('<strong>'))
  }
  const original = events.find(e => e.evento === 'CRIADO')
  const notification = '/notifications/' + original.eventoId
  for (let i = 0; i < 2; i++) {
    await api(notification + '/read', token, undefined, 'PUT', 200)
    assert.equal((await api(notification, token)).lida, true)
    assert.equal(await unread(), 2)
  }
  assert.deepEqual((await list()).filter(item => item.lida).map(item => item.id), [original.eventoId])
  console.log('Duas filas, três eventos durante indisponibilidade, entrega única e leitura idempotente OK')
  return original
}

export async function checkRecovery(db, original) {
  const broker = brokerClient()
  async function publish(event) {
    const result = await broker('exchanges/%2F/mindfocus.event.exchange/publish', {
      properties: { content_type: 'application/json', delivery_mode: 2 },
      routing_key: 'habito.criado', payload: JSON.stringify(event), payload_encoding: 'string',
    })
    assert.ok(result.routed)
  }

  const make = nome => ({ ...original, nome, eventoId: randomUUID(), habitoId: randomUUID() })
  const temporary = make('Falha transitoria')
  const permanent = make('Falha persistente')
  const invalid = { ...make('Versao desconhecida'), versao: 42 }
  const legacy = { ...make('Formato antigo'), evento: 'CONCLUIDO', userEmail: 'legado@example.test' }
  delete legacy.versao
  delete legacy.eventoId

  await db.query('USE mindfocus_test')
  async function count(event) {
    const [[row]] = await db.execute('SELECT COUNT(*) n FROM notificacoes WHERE mensagem LIKE ?',
      ['%' + event.nome + '%'])
    return row.n
  }
  await publish({ ...original, userEmail: 'anterior@example.test' })
  await publish(legacy)
  await publish({ ...legacy, userEmail: 'outro@example.test' })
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
      const events = await inspect(broker, errorsQueue, 10)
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
