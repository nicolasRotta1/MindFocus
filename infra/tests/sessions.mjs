import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const habits = 'http://127.0.0.1:' + (process.env.TEST_HABITO_PORT || 18080) + '/api'
const notifications = 'http://127.0.0.1:' + (process.env.TEST_NOTIFICATION_PORT || 18090) + '/api'

export async function checkSessionStatus(token, expected) {
  for (const url of [habits + '/usuarios/atual', notifications + '/notifications/unread/count']) {
    const response = await fetch(url, {
      headers: { Authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(15000),
    })
    await response.body?.cancel()
    assert.equal(response.status, expected, url)
  }
}

// Aproveita o reinício da suíte de migrações para verificar o estado das duas sessões.
export async function prepareSessions() {
  const email = 'sessoes@example.test'
  const senha = randomUUID()
  async function post(action, body, token) {
    const headers = { 'Content-Type': 'application/json' }
    if (token) headers.Authorization = 'Bearer ' + token
    const response = await fetch(habits + '/auth/' + action, {
      method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
    })
    assert.equal(response.status, 200, action)
    if (action === 'login') return (await response.json()).token
    await response.body?.cancel()
  }

  await post('register', { email, senha, nome: 'Sessões' })
  const first = await post('login', { identificador: email, senha })
  const second = await post('login', { identificador: email, senha })
  assert.ok(first && second && first !== second, 'Cada login deve gerar uma sessão diferente')
  await checkSessionStatus(first, 200)
  await post('logout', undefined, first)

  return async () => {
    await checkSessionStatus(first, 401)
    await checkSessionStatus(second, 200)
  }
}
