import test from 'node:test'
import assert from 'node:assert/strict'
import { memory, handle, valid, ttl, maxLife } from '../server/model.mjs'
const epoch = Date.parse('2026-12-22')
async function pair(join = true) {
  const db = memory()
  const ask = async (type, data = {}, ms = 0) => (await handle(db, { type, ...data }, epoch + ms)).reply
  const start = await ask('create'),
    { code, token } = start
  const a = { code, token }
  const enter = () => ask('join', { code })
  const b = join ? { code, token: (await enter()).token } : null
  const sync = (who, ms) => ask('sync', who, ms)
  const touch = (who, seq, down, ms) => ask('touch', { ...who, seq, down }, ms)
  return { db, ask, start, a, b, sync, enter, touch }
}
test('Two seats only, room code alone cannot read notes or drawings', async () => {
  const { a, b, ask, start, sync, enter } = await pair()
  assert.ok(valid(a.code))
  assert.notEqual(a.token, b.token)
  assert.ok(!JSON.stringify(start.people).includes(a.token))
  assert.equal((await enter()).error, 'full')
  assert.equal((await sync({ code: a.code })).error, 'expired')
  assert.equal((await ask('resume', { ...a, token: 'fake' })).error, 'expired')
  assert.equal((await sync(b)).me, 1)
  assert.ok(!JSON.stringify(await sync(b)).includes(a.token))
})
test('Only one guest can take a seat if invites arrive together', async () => {
  const { enter } = await pair(false)
  const r = await Promise.all([enter(), enter(), enter()])
  assert.equal(r.filter((x) => x.token).length, 1)
  assert.equal(r.filter((x) => x.error === 'full').length, 2)
})
test('Touch overlap, stale press, held renewal, release, away and an expired hold', async () => {
  const { a, b, touch, ask, sync } = await pair()
  assert.equal((await touch(a, 1, true, 1)).joined, 0)
  assert.equal((await touch(b, 1, true, 630)).joined, epoch + 630)
  for (const p of [a, b]) await ask('sync', { ...p, pressed: true, lease: 1 }, 2200)
  assert.equal((await sync(a, 4360)).joined, epoch + 630)
  assert.equal((await touch(a, 2, false, 4500)).joined, 0)
  assert.equal((await touch(a, 1, true, 4600)).joined, 0)
  assert.ok((await touch(a, 3, true, 4700)).joined)
  assert.equal((await ask('away', { ...b, seq: 2 }, 4780)).joined, 0)
  assert.equal((await sync(a, 4810)).people[1].online, false)
  assert.ok((await touch(b, 3, true, 4900)).joined)
  assert.equal((await sync(a, 8600)).joined, 0)
})
test('Playback epoch, pause and resume shared with guest', async () => {
  const { a, b, ask, sync } = await pair()
  const tune = await ask('music', { ...a, index: 1, on: true }, 250)
  assert.equal(tune.music.start, epoch + 610)
  assert.deepEqual((await sync(b, 850)).music, tune.music)
  const pause = await ask('music', { ...b, index: 1, on: false }, 1110)
  assert.equal(pause.music.phase, 500)
  assert.equal((await ask('music', { ...a, index: 1, on: true }, 2400)).music.phase, 500)
  assert.equal((await ask('music', { ...b, index: 0, on: true, reset: true }, 2720)).music.phase, 0)
})
test('Hugs respect rate limit, strokes belong to the artist, invalid points rejected', async () => {
  const { a, b, ask, sync } = await pair()
  for (let i = 0; i < 2; i++) await ask('hug', a, 50 + i)
  assert.equal((await sync(b, 100)).people[0].hugs, 1)
  let stroke = { id: 'x1', col: 1, points: [832, 882] }
  for (const who of [a, b]) await ask('ink', { ...who, ...stroke }, 340)
  assert.equal((await sync(a, 345)).drawing.length, 2)
  assert.equal((await ask('ink', { ...a, ...stroke, points: [Infinity] }, 348)).error, 'invalid')
  let reply = await ask('undo', a, 350)
  assert.equal(reply.drawing.length, 1)
  assert.equal(reply.drawing[0].i, 1)
  assert.equal((await ask('sync', { ...b, last: reply.drawingRev }, 370)).drawing, undefined)
  assert.equal((await ask('clear', b, 390)).drawing.length, 0)
})
test('Calendar dates, privacy on guest exit, host closure and expiry', async () => {
  const { a, b, ask, enter, sync } = await pair()
  const params = {
    ...a,
    profile: { name: ' A ', to: 'B', note: 'secret', city: 'Pune' },
    since: '2022-02-31',
  }
  assert.equal((await ask('profile', params)).error, 'date')
  params.since = '2024-01-08'
  await ask('profile', params)
  assert.equal((await sync(b)).people[0].note, 'secret')
  await ask('leave', b)
  assert.equal((await sync(b)).error, 'expired')
  const replacement = await enter()
  assert.equal(replacement.people[0].note, '')
  assert.equal(replacement.since, '')
  await ask('leave', a)
  assert.equal((await sync(a)).error, 'expired')
  const x = await pair()
  assert.equal((await x.sync(x.a, ttl + 1)).error, 'expired')
  const y = await pair()
  for (let i = ttl / 2; i < maxLife; i += ttl / 2) assert.ok(!(await y.sync(y.a, i)).error)
  assert.equal((await y.sync(y.a, maxLife + 1)).error, 'expired')
})
