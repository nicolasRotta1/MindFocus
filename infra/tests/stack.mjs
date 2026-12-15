import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'

const profile = process.argv.includes('--local') ? 'default' : 'docker'
export const project = 'mindfocus-test-' + randomBytes(6).toString('hex')
const secret = randomBytes(32).toString('hex')

export function compose(...args) {
  return execFileSync('docker', ['compose', '-p', project, '-f', 'compose.test.yml', ...args], {
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    env: { ...process.env, TEST_SECRET: secret, TEST_PROFILE: profile },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim()
}

// A API de gestão pertence apenas ao broker descartável, em porta aleatória de loopback.
export function brokerClient() {
  const base = 'http://' + compose('port', 'rabbitmq', '15672') + '/api/'
  return async (path, body) => {
    const response = await fetch(base + path, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from('focus_test:' + secret).toString('base64'),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) throw new Error('RabbitMQ HTTP ' + response.status)
    return response.json()
  }
}

export function queueStatus() {
  const output = compose('exec', '-T', 'rabbitmq', 'rabbitmqctl', '-q', 'list_queues',
    'name', 'messages_ready', 'messages_unacknowledged', 'consumers')
  console.log('Fila, prontas, em processamento, consumidores\n' + output)
}

export async function withStack(run, services = []) {
  console.log('Ambiente de teste', project, 'perfil', profile)
  let database
  try {
    compose('up', '--detach', '--build', '--quiet-build', '--wait', '--wait-timeout', '240', ...services)
    const address = compose('port', 'mysql', '3306')
    database = await mysql.createConnection({
      host: '127.0.0.1',
      port: Number(address.split(':').at(-1)),
      user: 'root',
      password: secret,
      database: 'performance_schema',
      dateStrings: true,
    })
    const frontend = services.length ? null : 'http://' + compose('port', 'frontend', '80')
    await run(frontend, database)
  } finally {
    try {
      await database?.end()
    } finally {
      compose('--profile', 'legacy', 'down', '--volumes', '--rmi', 'local')
    }
  }
}
