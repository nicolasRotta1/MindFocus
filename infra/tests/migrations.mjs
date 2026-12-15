import { mkdtempSync, readFileSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { compose, project, withStack } from './stack.mjs'

// As inicializações repetidas medem compatibilidade, sem benchmark da JVM.
process.env.TEST_JVM_OPTIONS = '-XX:TieredStopAtLevel=1'
const services = ['habito-service', 'notification-service']
const legacy = ['legacy-habito', 'legacy-notification']
const tables = ['usuarios', 'habitos', 'habitos_concluidos', 'notificacoes']
const histories = ['flyway_habito_history', 'flyway_notification_history']
const images = services.map(service => project + '-legacy-' + service + ':d966de4')

// As duas aplicações reconhecem o mesmo legado antes da primeira migração.
for (const name of ['V1.txt', 'metadata.sql']) {
  const copies = services.map(service =>
    readFileSync('../Back-end/' + service + '/src/main/resources/db/schema/' + name, 'utf8').replaceAll('\r\n', '\n'))
  assert.equal(copies[0], copies[1], 'Contrato divergente entre serviços em ' + name)
}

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

// As migrações de ensaio só existem em /app/config de contêineres descartáveis.
function installFixture(index, fail = false) {
  const dir = mkdtempSync('migration-')
  const base = '../Back-end/' + services[index] + '/src/main/resources/db/schema/'
  const contract = readFileSync(base + 'V1.txt', 'utf8')
  const table = index ? 'notificacoes' : 'habitos'
  const files = {
    'application.properties': 'spring.flyway.locations=classpath:db/migration,filesystem:/app/config\n' +
      'mindfocus.schema-contracts=file:/app/config/\n',
    'V1.txt': contract,
    'V2.txt': contract + table + ' column revisao int YES NULL -\n',
    'V2__review.sql': 'ALTER TABLE ' + table + ' ADD COLUMN revisao INT NULL;\n' +
      (fail ? "SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'interrupcao de teste';\n" : ''),
  }
  try {
    for (const [name, data] of Object.entries(files)) writeFileSync(dir + '/' + name, data)
    compose('cp', dir, services[index] + ':/app/config')
  } finally {
    for (const name of Object.keys(files)) rmSync(dir + '/' + name, { force: true })
    rmdirSync(dir)
  }
}

function expectRefusal(service, pattern) {
  assert.throws(() => start(service))
  const logs = compose('logs', '--no-color', service)
  assert.ok(pattern.test(logs), service + ' deveria recusar a inicialização por ' + pattern)
}

async function legacyWrite(rows) {
  const base = 'http://' + compose('port', legacy[0], '8080') + '/api/'
  const email = 'legacy@example.test'
  const senha = randomUUID()
  async function request(path, body, token) {
    const headers = { 'Content-Type': 'application/json' }
    if (token) headers.Authorization = 'Bearer ' + token
    const result = await fetch(base + path, {
      method: body ? 'POST' : 'GET', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
    })
    assert.ok(result.ok, 'Falha de compatibilidade com ' + path)
    return result
  }
  const register = await request('auth/register', { nome: 'Legado', email, senha })
  await register.text()
  const { token } = await (await request('auth/login', { identificador: email, senha })).json()
  assert.ok(token)
  const nome = 'Retorno ao legado'
  const created = await request('habitos', { nome, tipo: 'SIM_NAO', frequencia: 'DIARIO' }, token)
  const { id } = await created.json()
  const habits = await (await request('habitos', undefined, token)).json()
  assert.ok(habits.some(h => h.nome === nome && h.id === id))
  const end = Date.now() + 30000
  while (Date.now() < end) {
    const messages = await rows('SELECT * FROM notificacoes WHERE mensagem LIKE ?', ['%' + nome + '%'])
    if (messages.length) return
    await delay(250)
  }
  assert.fail('O consumidor anterior não gravou na tabela expandida')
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

  async function history(versions = [1, 1]) {
    for (const [index, table] of histories.entries()) {
      const applied = await rows("SELECT version, success FROM ?? WHERE type = 'SQL' ORDER BY installed_rank", [table])
      assert.deepEqual(applied.map(row => row.version), Array.from({ length: versions[index] }, (_, i) => String(i + 1)))
      assert.ok(applied.every(row => Number(row.success) === 1))
    }
    return snapshot(histories)
  }

  const mode = process.argv[2] ?? 'all'
  assert.ok(['all', 'fresh', 'legacy', 'recovery'].includes(mode))
  compose('build', '--quiet', ...services)
  if (mode === 'fresh' || mode === 'all') {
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
      installFixture(first)
      compose('stop', services[first])
      start(services[first])
      const versions = first ? [1, 2] : [2, 1]
      const mixed = await history(versions)
      compose('stop', ...services)
      start(...services)
      assert.deepEqual(await history(versions), mixed)
      compose('stop', ...services)
      console.log('Banco novo, V1 e versões independentes OK', versions)
    }
  }

  if (mode === 'legacy' || mode === 'all') {
    await useDatabase('previous')
    start(...legacy)
    compose('stop', ...legacy)
    for (const index of [1, 2]) {
      const user = randomUUID()
      const habit = randomUUID()
      await rows("INSERT INTO usuarios (id,nome,email,senha) VALUES (UUID_TO_BIN(?),'Teste',?,'inativo')",
        [user, 'teste' + index + '@example.test'])
      await rows(`INSERT INTO habitos (id,usuario_id,nome,concluido,tipo,status,frequencia,criado_em,progresso,meta_valor,unidade)
        VALUES (UUID_TO_BIN(?),UUID_TO_BIN(?),'Leitura',0,'QUANTITATIVO','PENDENTE','DIARIO',?,45,10,'páginas')`,
        [habit, user, '2026-01-03 15:20:11.12345' + index])
      for (const day of ['2026-01-04','2026-01-05']) {
        await rows('INSERT INTO habitos_concluidos (id,habito_id,date,valor) VALUES (UUID_TO_BIN(?),UUID_TO_BIN(?),?,?)',
          [randomUUID(), habit, day, index === 1 ? 4.5 : null])
      }
      await rows(`INSERT INTO notificacoes (id,usuario_id,titulo,mensagem,tipo,lida,criada_em)
        VALUES (UUID_TO_BIN(?),UUID_TO_BIN(?),'Teste','Leitura','CRIADO',1,'2026-01-03 15:20:12')`, [randomUUID(), user])
    }
    await rows("INSERT INTO habitos_concluidos (id,habito_id,date,valor) VALUES (UUID_TO_BIN(UUID()),NULL,'2026-01-06',NULL)")
    const before = await snapshot(tables)
    assert.deepEqual(before.map(records => records.length), [2, 2, 5, 2])
    assert.deepEqual(before[1].map(h => h.criado_em.slice(-6)).sort(), ['123451','123452'])
    assert.ok(before[1].every(h => Buffer.isBuffer(h.id) && h.id.length === 16))
    const constraints = async () => {
      await assert.rejects(rows(`INSERT INTO habitos_concluidos (id,habito_id,date)
        SELECT UUID_TO_BIN(UUID()),id,'2026-01-04' FROM habitos LIMIT 1`), { code: 'ER_DUP_ENTRY' })
      await assert.rejects(rows(`INSERT INTO habitos_concluidos (id,habito_id,date)
        VALUES (UUID_TO_BIN(UUID()),UUID_TO_BIN(UUID()),'2026-01-04')`), { code: 'ER_NO_REFERENCED_ROW_2' })
      await assert.rejects(rows('UPDATE habitos SET usuario_id=UUID_TO_BIN(UUID())'), { code: 'ER_NO_REFERENCED_ROW_2' })
    }
    await constraints()
    start(...services)
    await history()
    await constraints()
    assert.deepEqual(await snapshot(tables), before)
    installFixture(0)
    installFixture(1)
    compose('stop', ...services)
    start(...services)
    const migrated = await history([2,2])
    const expanded = before.map((records, i) =>
      [1,3].includes(i) ? records.map(row => ({...row, revisao: null})) : records)
    assert.deepEqual(await snapshot(tables), expanded)
    await constraints()
    compose('stop', ...services)
    start(...legacy)
    await legacyWrite(rows)
    const afterWrite = await snapshot(tables)
    assert.deepEqual(afterWrite.map(records => records.length), [3, 3, 5, 3])
    for (const [i, original] of expanded.entries()) {
      const preserved = afterWrite[i].filter(row => original.some(old => old.id.equals(row.id)))
      assert.deepEqual(preserved, original)
    }
    const user = afterWrite[0].find(row => row.email === 'legacy@example.test')
    for (const index of [1, 3]) {
      const inserted = afterWrite[index].find(row => row.usuario_id.equals(user.id))
      assert.equal(inserted.revisao, null)
    }
    compose('stop', ...legacy)
    for (let i = 0; i < 2; i++) {
      start(...services)
      assert.deepEqual(await history([2,2]), migrated)
      assert.deepEqual(await snapshot(tables), afterWrite)
      await constraints()
      compose('stop', ...services)
    }
    console.log('Legado, expansão, leitura e escrita anteriores, dois reinícios e precisão OK')
  }

  if (mode === 'recovery' || mode === 'all') {
    await useDatabase('unknownbase')
    await rows('CREATE TABLE alheia (id INT PRIMARY KEY)')
    for (const service of services) expectRefusal(service, /Destino desconhecido/)
    assert.equal((await rows('SHOW TABLES')).length, 1)
    await useDatabase('unexpected')
    start(...legacy)
    compose('stop', ...legacy)
    await rows('ALTER TABLE habitos_concluidos DROP FOREIGN KEY ??',
      [(await rows("SELECT constraint_name AS fk FROM information_schema.referential_constraints WHERE constraint_schema=DATABASE() AND table_name='habitos_concluidos'"))[0].fk])
    expectRefusal(services[0], /Estrutura incompatível com V1 na tabela habitos_concluidos/)
    await rows('ALTER TABLE habitos_concluidos ADD FOREIGN KEY (habito_id) REFERENCES habitos(id)')
    await rows('ALTER TABLE notificacoes MODIFY titulo VARCHAR(100) NOT NULL')
    expectRefusal(services[1], /Estrutura incompatível com V1 na tabela notificacoes/)
    assert.equal((await rows('SHOW TABLES')).length, tables.length)
    await rows('ALTER TABLE notificacoes MODIFY titulo VARCHAR(255) NOT NULL')
    await rows('DROP TABLE habitos_concluidos')
    expectRefusal(services[1], /Estrutura incompatível com V1 na tabela habitos_concluidos/)
    assert.equal((await rows('SHOW TABLES')).length, tables.length - 1)

    await useDatabase('backupbase')
    start(...services)
    compose('stop', ...services)
    await rows("INSERT INTO usuarios (id,nome,email,senha) VALUES (UUID_TO_BIN(UUID()),'Backup','backup@example.test','inativo')")
    const before = await snapshot([...tables, ...histories])
    const mysql = command => compose('exec','-T','mysql','sh','-c','MYSQL_PWD="$MYSQL_ROOT_PASSWORD" ' + command)
    mysql('mysqldump -uroot --single-transaction --hex-blob --no-tablespaces backupbase > /tmp/before.sql')
    await rows('UPDATE flyway_notification_history SET checksum=checksum+1 WHERE version=1')
    expectRefusal(services[1], /checksum mismatch/i)
    await rows('UPDATE flyway_notification_history SET checksum=checksum-1 WHERE version=1')
    installFixture(0, true)
    expectRefusal(services[0], /interrupcao de teste/)
    assert.equal((await rows("SHOW COLUMNS FROM habitos LIKE 'revisao'")).length, 1)
    assert.equal((await rows('SELECT * FROM flyway_habito_history WHERE success=0')).length, 1)
    assert.throws(() => start(services[0]))
    expectRefusal(services[1], /Histórico incompleto ou com falha em flyway_habito_history/)
    await useDatabase('restored')
    mysql('mysql -uroot restored < /tmp/before.sql')
    start(...services)
    assert.deepEqual(await snapshot([...tables, ...histories]), before)
    compose('stop', ...services)
    await rows('DROP TABLE habitos_concluidos')
    expectRefusal(services[0], /Estrutura incompatível/)
    console.log('Destino, divergência, checksum, DDL interrompido e restauração OK')
  }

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
