import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { compose, project, withStack } from './stack.mjs'

const services = ['habito-service', 'notification-service']
const legacy = ['legacy-habito', 'legacy-notification']
const tables = ['usuarios', 'habitos', 'habitos_concluidos', 'notificacoes']
const histories = ['flyway_habito_history', 'flyway_notification_history']
const images = services.map(service => project + '-legacy-' + service + ':d966de4')

const built = []

function buildLegacy() {
  for (const [index, service] of services.entries()) {
    const input = execFileSync('git', ['-C', '..', 'archive', 'd966de4:Back-end/' + service], {
      maxBuffer: 32 * 1024 * 1024,
    })
    execFileSync('docker', ['build', '-q', '-t', images[index], '-'], {
      input, stdio: ['pipe', 'inherit', 'inherit'],
    })
    built.push(images[index])
  }
}

function start(...names) {
  compose('up', '--no-deps', '--wait', '--wait-timeout', '180', ...names)
}

async function verify(_, db) {
  const rows = async (sql, args) => (await db.query(sql, args))[0]
  async function useDatabase(name) {
    process.env.TEST_DATABASE = name
    await rows('CREATE DATABASE ??', [name])
    await rows("GRANT ALL ON ??.* TO 'focus_test'@'%'", [name])
    await rows('USE ??', [name])
  }

  async function snapshot(names) {
    return Promise.all(names.map(name => rows('SELECT * FROM ?? ORDER BY 1', [name])))
  }

  async function history() {
    for (const table of histories) {
      const applied = await rows('SELECT version, success FROM ?? WHERE type = "SQL"', [table])
      assert.equal(applied.length, 1)
      assert.equal(applied[0].version, '1')
      assert.equal(Number(applied[0].success), 1)
    }
    return snapshot(histories)
  }

  compose('build', '--quiet', ...services)
  for (const first of [0, 1]) {
    await useDatabase('empty' + first)
    start(services[first])
    const names = (await rows('SHOW TABLES')).map(row => Object.values(row)[0])
    assert.deepEqual(names.sort(), [...(first ? tables.slice(3) : tables.slice(0, 3)), histories[first]].sort())
    start(services[1 - first])
    const before = await history()
    compose('stop', ...services)
    start(...services)
    assert.deepEqual(await history(), before)
    compose('stop', ...services)
    console.log('Criação e reinício OK, primeiro serviço', services[first])
  }

  await useDatabase('previous')
  start(...legacy)
  compose('stop', ...legacy)
  const [user, habit, notice] = Array.from({ length: 3 }, () => randomUUID())
  await rows("INSERT INTO usuarios (id,nome,email,senha) VALUES (UUID_TO_BIN(?),'Teste','teste@example.test','inativo')", [user])
  await rows(`INSERT INTO habitos (id,usuario_id,nome,concluido,tipo,status,frequencia,criado_em,progresso,meta_valor,unidade)
    VALUES (UUID_TO_BIN(?),UUID_TO_BIN(?),'Leitura',0,'QUANTITATIVO','PENDENTE','DIARIO','2026-01-03 15:20:11.123456',45,10,'páginas')`, [habit, user])
  const addDay = () => rows(`INSERT INTO habitos_concluidos (id,habito_id,date,valor)
    VALUES (UUID_TO_BIN(?),UUID_TO_BIN(?),'2026-01-04',4.5)`, [randomUUID(), habit])
  await addDay()
  await assert.rejects(addDay, { code: 'ER_DUP_ENTRY' })
  await rows(`INSERT INTO notificacoes (id,usuario_id,titulo,mensagem,tipo,lida,criada_em)
    VALUES (UUID_TO_BIN(?),UUID_TO_BIN(?),'Teste','Leitura','CRIADO',1,'2026-01-03 15:20:12')`, [notice, user])
  const before = await snapshot(tables)
  assert.ok(before.every(records => records.length === 1))
  start(...services)
  const migrated = await history()
  assert.deepEqual(await snapshot(tables), before)
  compose('stop', ...services)
  start(...legacy)
  assert.deepEqual(await snapshot(tables), before)
  compose('stop', ...legacy)
  start(...services)
  assert.deepEqual(await history(), migrated)
  assert.deepEqual(await snapshot(tables), before)
  compose('stop', ...services)
  console.log('Migração, versão anterior e reinício sem alteração dos dados OK')

  await useDatabase('unexpected')
  start(...legacy)
  compose('stop', ...legacy)
  await rows('ALTER TABLE habitos_concluidos DROP FOREIGN KEY ??',
    [(await rows("SELECT constraint_name AS fk FROM information_schema.referential_constraints WHERE constraint_schema=DATABASE() AND table_name='habitos_concluidos'"))[0].fk])
  await rows('ALTER TABLE notificacoes MODIFY titulo VARCHAR(100) NOT NULL')
  for (const service of services) {
    assert.throws(() => start(service))
    assert.ok(compose('logs', '--no-color', service).includes('Estrutura incompatível com V1'), service)
  }
  assert.equal((await rows('SHOW TABLES')).length, tables.length)
  console.log('Estruturas divergentes recusadas antes do histórico OK')
}

try {
  buildLegacy()
  await withStack(verify, ['mysql', 'rabbitmq'])
} finally {
  delete process.env.TEST_DATABASE
  for (const image of built) {
    execFileSync('docker', ['image', 'rm', image], { stdio: 'ignore' })
  }
}
