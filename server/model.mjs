// Same protocol for Socket.IO, HTTP recovery and owner-only preview.
// Session credentials are never included in a partner's snapshot.
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const random = (n) =>
  Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => alphabet[b % 32]).join('')
export const ttl = 60 * 60 * 1000,
  maxLife = 1000 * 60 * 60 * 8
export const valid = (s) => typeof s === 'string' && /^[A-HJ-NP-Z2-9]{10}$/.test(s)
const clip = (s, n) =>
  typeof s === 'string'
    ? Array.from(s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu, ' ').trim())
        .slice(0, n)
        .join('')
    : ''
const fresh = (p, t) => !!p && p.seen + 7400 > t
const pressing = (p, t) => !!p && p.held > t
function check(x, msg = 'invalid') {
  if (!x) throw new Error(msg)
}
function profile(s = {}) {
  return { name: clip(s.name, 24), city: clip(s.city, 28), note: clip(s.note, 120), to: clip(s.to, 24) }
}
function seat(t, s) {
  return { token: random(32), profile: profile(s), held: 0, seen: t, seq: 0, hugs: 0, hugAt: 0 }
}
export function create(t, info) {
  return {
    code: random(10),
    born: t,
    rev: 1,
    people: [seat(t, info), null],
    music: { on: false, index: 0, start: 0, phase: 0 },
    since: '',
    joined: 0,
    drawing: [],
    drawingRev: 0,
  }
}
export function snapshot(r, me, now, last = -1) {
  return {
    now,
    me,
    code: r.code,
    rev: r.rev,
    people: r.people.map((p) =>
      p
        ? {
            ...p.profile,
            online: fresh(p, now),
            down: pressing(p, now),
            held: p.held,
            seen: p.seen,
            hugs: p.hugs,
            hugAt: p.hugAt,
            seq: p.seq,
          }
        : null,
    ),
    since: r.since,
    joined: r.people.every((x) => pressing(x, now)) ? r.joined : 0,
    music: r.music,
    drawingRev: r.drawingRev,
    ...(last !== r.drawingRev ? { drawing: r.drawing } : {}),
  }
}
export function run(r, q, t) {
  let slot = r.people.findIndex((p) => p && p.token === q.token)
  check(r.born + maxLife > t, 'expired')
  if (q.type === 'join' && slot < 0) {
    check(!r.people[1], 'full')
    r.people[1] = seat(t, q.profile)
    slot = 1
  } else check(slot >= 0, 'expired')
  const p = r.people[slot]
  let changed = true,
    share = true
  const both = r.people.every((x) => pressing(x, t))
  if (!both) r.joined = 0
  if (q.type === 'sync') {
    share = false
    if (pressing(p, t) && p.seq === q.lease && q.pressed === true && p.held - t < 2400) p.held = t + 3600
    else if (pressing(p, t) && (!q.pressed || q.lease !== p.seq) && p.seq <= q.lease) {
      p.held = 0
      share = true
    } else if (t - p.seen < 2000) changed = false
  } else if (q.type === 'touch') {
    check(Number.isSafeInteger(q.seq) && q.seq >= 0)
    if (q.seq > p.seq) {
      p.seq = q.seq
      p.held = q.down === true ? t + 3600 : 0
    }
  } else if (q.type === 'leave') {
    if (slot === 0) return { remove: true, slot, changed: true, share: true }
    r.people[1] = null
    r.drawing = []
    r.drawingRev++
    r.since = ''
    r.music.on = false
    r.people[0].held = 0
    r.people[0].profile.note = ''
    r.people[0].profile.to = ''
  } else if (q.type === 'away') {
    if (!Number.isSafeInteger(q.seq) || q.seq >= p.seq) {
      p.held = 0
      p.seen = 0
      p.seq = Math.max(p.seq, Number.isSafeInteger(q.seq) ? q.seq : 0)
    } else changed = false
  } else if (q.type === 'profile') {
    p.profile = profile(q.profile)
    if (q.since !== undefined) {
      let d = String(q.since)
      check(
        !d ||
          (/^\d{4}-\d\d-\d\d$/.test(d) &&
            d >= '1900-01-01' &&
            isFinite(Date.parse(d)) &&
            new Date(d).toISOString().slice(0, 10) === d &&
            Date.parse(d) < t + 86400000),
        'date',
      )
      r.since = d
    }
  } else if (q.type === 'hug') {
    check(fresh(r.people[1 - slot], t), 'alone')
    if (t - p.hugAt >= 1100) {
      p.hugs++
      p.hugAt = t
    }
  } else if (q.type === 'music') {
    let m = r.music
    check(q.index === 0 || q.index === 1)
    const phase =
      q.index !== m.index || q.reset ? 0 : m.on ? Math.max(0, t - m.start) + m.phase : m.phase
    r.music = { index: q.index, on: !!q.on, phase: phase % 32000, start: t + (q.on ? 360 : 0) }
  } else if (q.type === 'ink') {
    check(Array.isArray(q.points) && q.points.length > 0 && q.points.length <= 100)
    check(Number.isInteger(q.col) && q.col >= 0 && q.col <= 4)
    check(typeof q.id === 'string' && /^[a-z0-9]{1,16}$/.test(q.id))
    let a = r.drawing.find((x) => x.id === q.id && x.i === slot)
    if (!a) {
      a = { id: q.id, i: slot, c: q.col, p: [] }
      r.drawing.push(a)
    }
    for (let v of q.points) {
      check(Number.isSafeInteger(v) && v >= 0 && v <= 1048575)
      if (a.p.length < 200) a.p.push(v)
    }
    if (r.drawing.length > 42) r.drawing.shift()
    r.drawingRev++
  } else if (q.type === 'undo' || q.type === 'clear') {
    if (q.type === 'clear') r.drawing = r.drawing.filter((a) => a.i !== slot)
    else {
      const i = r.drawing.findLastIndex((a) => a.i === slot)
      if (i >= 0) r.drawing.splice(i, 1)
    }
    r.drawingRev++
  } else if (!['join', 'resume'].includes(q.type)) throw Error('invalid')
  if (changed) {
    if (q.type !== 'away') p.seen = t
    r.rev++
    if (!r.people.every((x) => pressing(x, t))) r.joined = 0
    else if (!both || !r.joined) r.joined = t
  }
  return { slot, changed, share }
}
export async function handle(store, q, t = Date.now()) {
  try {
    if (q?.type === 'create') {
      const r = create(t, q.profile)
      check(await store.insert(r, t), 'retry')
      return { reply: { ...snapshot(r, 0, t), token: r.people[0].token }, room: r }
    }
    check(valid(q?.code), 'code')
    for (let k = 0; k < 6; k++) {
      const r = await store.read(q.code, t)
      check(r, q.type === 'join' ? 'missing' : 'expired')
      const old = r.rev
      const { slot, changed, remove, share } = run(r, q, t)
      if (changed && !(await store.update(r, old, t, remove))) continue
      if (remove) return { reply: { left: true }, closed: r.code }
      const reply =
        q.type === 'leave'
          ? { left: true }
          : {
              ...snapshot(r, slot, t, q.last),
              ...(q.type === 'join' ? { token: r.people[slot].token } : {}),
            }
      return { reply, room: share ? r : null, slot }
    }
    throw Error('retry')
  } catch (e) {
    const allowed = ['invalid', 'expired', 'code', 'missing', 'full', 'retry', 'alone', 'date']
    return { reply: { error: allowed.includes(e.message) ? e.message : 'service' } }
  }
}
export function memory() {
  let db = new Map()
  const prune = (t) => {
    for (let [key, v] of db) if (v.expires < t) db.delete(key)
  }
  return {
    insert(r, t) {
      prune(t)
      if (db.has(r.code) || db.size >= 500) return false
      db.set(r.code, { expires: t + ttl, row: structuredClone(r) })
      return true
    },
    read(code, t) {
      let v = db.get(code)
      if (v && v.expires > t) return structuredClone(v.row)
    },
    update(r, old, t, remove) {
      if (db.get(r.code)?.row.rev !== old) return false
      if (remove) db.delete(r.code)
      else db.set(r.code, { expires: Math.min(t + ttl, r.born + maxLife), row: structuredClone(r) })
      return true
    },
    prune,
  }
}
