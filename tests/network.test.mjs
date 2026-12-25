import { test } from 'node:test'
import assert from 'node:assert/strict'
import { io } from 'socket.io-client'
import { makeServer } from '../server/index.mjs'
import { once } from 'node:events'
test(
  'Two real WebSocket clients, REST fallback, room teardown and socket disconnect',
  { timeout: 9000 },
  async (t) => {
    const srv = makeServer(),
      clients = []
    t.after(() => {
      for (const c of clients) c.disconnect()
      srv.stop()
    })
    srv.app.listen(0, '127.0.0.1')
    await once(srv.app, 'listening')
    const url = 'http://127.0.0.1:' + srv.app.address().port
    for (let i = 0; i < 2; i++) {
      const s = io(url, { transports: ['websocket'], forceNew: true })
      clients.push(s)
      await once(s, 'connect')
      assert.equal(s.io.engine.transport.name, 'websocket')
    }
    const [a, b] = clients
    const msg = (s, type, p = {}) => s.timeout(2500).emitWithAck('room', { ...p, type })
    const { code, token } = await msg(a, 'create')
    const left = { code, token }
    const joined = once(a, 'update')
    const right = { code, token: (await msg(b, 'join', { code })).token }
    assert.equal((await joined)[0].people[1].online, true)
    await msg(a, 'touch', { ...left, seq: 1, down: true })
    const heard = once(a, 'update')
    await msg(b, 'touch', { ...right, seq: 1, down: true })
    const pulse = (await heard)[0]
    assert.ok(pulse.joined)
    assert.equal(pulse.token, undefined)
    const post = async (body) =>
      await fetch(url + '/api/room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
    const pushed = once(b, 'update')
    const response = await post({ ...left, type: 'touch', seq: 2, down: false })
    assert.equal((await response.json()).joined, 0)
    assert.equal((await pushed)[0].joined, 0)
    const offline = once(a, 'update')
    b.disconnect()
    assert.equal((await offline)[0].people[1].online, false)
    assert.equal((await msg(a, 'leave', left)).left, true)
    assert.equal((await (await post({ type: 'join', code })).json()).error, 'missing')
  },
)
