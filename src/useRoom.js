import { useEffect, useRef, useState } from 'react'
import { call, connect, streaming, clean } from './link.js'
import { Player } from './audio.js'
import config from './config.js'
const guestProfile = () => ({
  name: config.sender,
  city: config.city,
  note: config.message,
  to: config.recipient,
})
const echo = () => ({
  name: '',
  city: '',
  note: '',
  to: '',
  seen: Date.now(),
  online: true,
  down: false,
  held: 0,
  hugs: 0,
  hugAt: 0,
})
const saved = {
  get() {
    try {
      return JSON.parse(sessionStorage.getItem('oneheart.session'))
    } catch {
      return null
    }
  },
  set(val) {
    try {
      if (val) sessionStorage.setItem('oneheart.session', JSON.stringify(val))
      else sessionStorage.removeItem('oneheart.session')
    } catch {}
  },
}
export function useRoom() {
  const [room, setRoom] = useState(null),
    [panel, setPanel] = useState(''),
    [busy, setBusy] = useState(false),
    [offline, problem] = useState(false),
    [local, setLocal] = useState(false)
  const [toast, setToast] = useState(null),
    [hug, setHug] = useState(0),
    [vol, setVol] = useState(config.volume),
    [audible, setSound] = useState(false)
  const [vibrate, setVibrate] = useState(config.haptics),
    [input, setInput] = useState(''),
    [freshArt, showInk] = useState(false)
  const [photo, setPhoto] = useState('')
  const ref = useRef(null)
  const a = (ref.current ??= {
    player: new Player(),
    auth: null,
    state: null,
    offset: 0,
    gen: 0,
    pressed: false,
    seq: 0,
    miss: 0,
    pause: 0,
    saved: 0,
    vol,
    muted: true,
    inkQueue: [],
    art: false,
  })
  const clock = () => Date.now() + a.offset
  a.player.clock = clock
  a.vibrate = vibrate
  a.panel = panel
  const notify = (key, name = '', ms = 2900) => {
    setToast({ key, name })
    clearTimeout(a.timer)
    a.timer = setTimeout(() => setToast(null), ms)
  }
  function sound(v = true) {
    if (v && !a.player.enable()) {
      notify('error')
      return
    }
    a.muted = !v
    setSound(v)
    a.player.volume(v ? a.vol : 0)
    if (v && a.state?.music) a.player.sync(a.state.music)
  }
  function level(v) {
    a.vol = v
    setVol(v)
    if (a.muted) sound(true)
    a.player.volume(v)
  }
  function buzz(p) {
    if (a.vibrate && navigator.vibrate)
      try {
        navigator.vibrate(p)
      } catch {}
  }
  function apply(data, start = 0, init = false) {
    if (!data || !a.auth || data.code !== a.auth.code) return
    const old = a.state
    if (!init && old && (data.rev < old.rev || (data.rev === old.rev && data.now < old.now))) return
    if (start && data.now) {
      const rtt = Date.now() - start
      if (init || rtt < Math.max(65, (a.best || 1000) + 20)) {
        a.offset = data.now - (Date.now() + start) / 2
        a.best = rtt
      }
    }
    a.miss = 0
    problem(false)
    const next = { ...data, drawing: data.drawing || old?.drawing || [] }
    delete next.token
    const i = 1 - next.me,
      p = next.people[i],
      was = old?.people[i]
    if (old && !init && p && p.hugAt > 0 && p.hugAt !== (was?.hugAt || 0) && clock() - p.hugAt < 3000) {
      setHug(Date.now())
      notify('hugFrom', p.name || '♥')
      buzz([50, 55, 110])
      a.player.cue(true)
    }
    if (
      !init &&
      data.drawingRev !== old?.drawingRev &&
      next.drawing.at(-1)?.i === i &&
      a.panel !== 'draw'
    )
      showInk(true)
    if (init) a.seq = next.people[next.me].seq || 0
    if (next.music && a.player.ctx) a.player.sync(next.music)
    a.state = next
    setRoom(next)
  }
  function reset(message) {
    a.gen++
    a.auth = null
    saved.set(null)
    a.offset = 0
    a.seq = 0
    a.pressed = false
    a.state = null
    a.inkQueue = []
    a.sending = false
    a.miss = 0
    clearTimeout(a.echo)
    clearTimeout(a.timer)
    setToast(null)
    setLocal(false)
    setRoom(null)
    setPanel('')
    setInput('')
    setPhoto('')
    setBusy(false)
    setHug(0)
    showInk(false)
    problem(false)
    a.player.sync({ on: false, start: -1, index: 0, phase: 0 })
    if (message) notify(message)
  }
  async function send(data, keep = false) {
    if (a.state?.solo) return simulate(data)
    if (!a.auth) return
    const token = a.auth,
      gen = a.gen,
      start = Date.now()
    try {
      const q = await call({ ...token, last: a.state?.drawingRev ?? -1, ...data }, keep)
      if (a.gen !== gen) return
      if (q.error) {
        if (q.error === 'expired' || q.error === 'missing') reset('expired')
        else if (data.type !== 'sync') notify(q.error === 'alone' ? 'alone' : 'error')
        else if (++a.miss >= 2) problem(true)
        return
      }
      if (q.left) {
        reset()
        return true
      }
      if (q.code) {
        apply(q, start, !a.state)
        if (data.type === 'sync' && a.pressed && data.lease === a.seq && !q.people[q.me].down)
          send({ type: 'touch', down: true, seq: ++a.seq })
      }
      return true
    } catch {
      if (gen !== a.gen) return
      if (++a.miss > 0) problem(true)
      if (data.type !== 'sync' && data.type !== 'away') notify('error')
    }
  }
  function simulate(q) {
    let r = a.state
    if (!r?.solo) return
    const now = Date.now(),
      others = r.people.map((x) => ({ ...x }))
    r = { ...r, people: others }
    if (q.type === 'profile') {
      Object.assign(others[0], q.profile)
      r.since = q.since
    }
    if (q.type === 'hug') {
      setHug(now)
      buzz([50, 50, 100])
      a.player.cue(true)
    }
    if (q.type === 'music') {
      let m = r.music
      r.music = {
        index: q.index,
        on: q.on,
        start: now + 140,
        phase:
          q.reset || m.index !== q.index
            ? 0
            : (m.phase + (m.on ? Math.max(0, now - m.start) : 0)) % 32000,
      }
      a.player.sync(r.music)
    }
    if (q.type === 'clear') r.drawing = []
    if (q.type === 'undo') r.drawing = r.drawing.slice(0, -1)
    if (q.type === 'ink') {
      let last = r.drawing.at(-1)
      r.drawing =
        last?.id === q.id
          ? [...r.drawing.slice(0, -1), { ...last, p: [...last.p, ...q.points] }]
          : [...r.drawing.slice(-41), { id: q.id, c: q.col, p: q.points, i: 0 }]
    }
    if (q.type === 'touch') {
      others[0].down = q.down
      others[0].held = q.down ? Infinity : 0
      others[1].down = false
      others[1].held = 0
      r.joined = 0
      clearTimeout(a.echo)
      if (q.down)
        a.echo = setTimeout(() => {
          if (!a.pressed || !a.state?.solo) return
          const v = {
            ...a.state,
            joined: Date.now(),
            people: [a.state.people[0], { ...a.state.people[1], down: true, held: Infinity }],
          }
          a.state = v
          setRoom(v)
        }, 455)
    }
    a.state = r
    setRoom(r)
    return true
  }
  function touch(d) {
    if (d === a.pressed || !a.state) return
    if (d && !a.muted) a.player.enable()
    a.pressed = d
    setLocal(d)
    if (d) buzz(17)
    send({ type: 'touch', down: d, seq: ++a.seq })
  }
  async function enter(type, manual = input) {
    if (a.starting) return
    if (type === 'solo') {
      a.gen++
      let v = {
        solo: true,
        me: 0,
        people: [{ ...echo(), ...guestProfile() }, echo()],
        since: config.anniversary,
        joined: 0,
        drawing: [],
        drawingRev: 0,
        music: { index: 0, on: false, start: 0, phase: 0 },
      }
      a.state = v
      setRoom(v)
      setPanel('')
      return
    }
    if (type === 'join' && clean(manual).length !== 10) {
      notify('invalid')
      return
    }
    setBusy(true)
    a.starting = true
    const start = Date.now(),
      gen = ++a.gen
    try {
      const info = type === 'resume' ? saved.get() : null
      const q = await call({ type, code: clean(manual), ...info, profile: guestProfile() })
      if (a.gen !== gen) return
      if (q.error) {
        if (type === 'resume' && q.error === 'expired') reset('expired')
        else
          notify(
            ['missing', 'full', 'code'].includes(q.error)
              ? q.error === 'code'
                ? 'invalid'
                : q.error
              : 'error',
          )
        return
      }
      a.auth = { code: q.code, token: q.token || info?.token }
      saved.set(a.auth)
      a.best = 0
      apply(q, start, true)
      if (type === 'create' && config.anniversary)
        send({ type: 'profile', profile: guestProfile(), since: config.anniversary })
      setPanel(type === 'create' ? 'invite' : '')
      if (type === 'join') buzz([38, 64, 45])
    } catch {
      notify('error')
    } finally {
      setBusy(false)
      a.starting = false
    }
  }
  function away() {
    if (a.state?.solo) {
      touch(false)
      return
    }
    if (!a.auth) return
    a.pressed = false
    setLocal(false)
    send({ type: 'away', seq: ++a.seq }, true)
  }
  function closeRoom() {
    if (a.state?.solo) reset()
    else if (offline) {
      send({ type: 'leave' }, true)
      reset()
    } else send({ type: 'leave' })
  }
  const sync = () => send({ type: 'sync', pressed: a.pressed, lease: a.seq })
  useEffect(() => {
    const un = connect(
      (data) => apply(data),
      (code) => {
        if (a.auth?.code === code) reset('expired')
      },
      () => {
        if (a.auth) send({ type: 'resume' })
      },
    )
    let end = false,
      timer
    const step = async () => {
      let delay = 440
      if (a.auth && !document.hidden) {
        const p = a.state?.people?.[1 - a.state.me]
        await sync()
        if (streaming()) delay = a.pressed ? 970 : 1940
        else
          delay = a.miss
            ? 1300
            : a.pressed || p?.down || a.panel === 'draw'
              ? 130
              : p?.online
                ? 315
                : 850
      }
      if (!end) timer = setTimeout(step, delay)
    }
    const vis = () => {
      if (document.hidden) away()
      else if (a.auth) send({ type: 'resume' })
    }
    const blur = () => touch(false)
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('pagehide', away)
    window.addEventListener('blur', blur)
    window.addEventListener('pageshow', vis)
    const linked = new URLSearchParams(location.hash.slice(1)).get('room'),
      code = clean(linked || '')
    if (linked) history.replaceState(null, '', location.pathname)
    const prev = linked && window.opener ? null : saved.get()
    if (prev?.token && (!linked || prev.code === code)) enter('resume', prev.code)
    else if (linked) {
      setInput(code)
      setPanel('join')
    }
    step()
    return () => {
      un()
      clearTimeout(timer)
      end = true
      document.removeEventListener('visibilitychange', vis)
      window.removeEventListener('pagehide', away)
      window.removeEventListener('blur', blur)
      window.removeEventListener('pageshow', vis)
      a.player.destroy()
    }
  }, [])
  const self = room?.people[room.me],
    peer = room?.people[1 - room.me]
  const active = !!(
    room &&
    local &&
    room.joined &&
    peer?.held > clock() &&
    self?.held > clock() &&
    !offline
  )
  const paired = !!(peer && (room?.solo || peer.seen + 7400 > clock()) && !offline)
  useEffect(() => {
    if (!active) return
    buzz([19, 62, 39])
    a.player.cue()
    const beat = () => {
      if (!a.state?.joined) return
      const dt = clock() - a.state.joined
      if (dt < 0) return
      const count = Math.floor(dt / 1020)
      if (count !== a.pulseId && dt % 1020 < 300) {
        a.pulseId = count
        a.player.beat()
        if (count % 2 === 1) buzz([35, 120, 38])
      }
    }
    a.pulseId = -1
    beat()
    const pulse = setInterval(beat, 45)
    return () => {
      clearInterval(pulse)
      if (navigator.vibrate)
        try {
          navigator.vibrate(0)
        } catch {}
    }
  }, [active])
  useEffect(() => {
    if (!panel) return
    touch(false)
    if (panel === 'draw') showInk(false)
  }, [panel])
  useEffect(() => {
    if (!room || room.solo) return
    const vals = [self?.held, peer?.held, peer?.seen + 7400].filter((i) => i > clock())
    if (vals.length) {
      const t = setTimeout(
        () => {
          if (a.state) setRoom({ ...a.state })
        },
        Math.min(...vals) - clock() + 16,
      )
      return () => clearTimeout(t)
    }
  }, [room])
  async function stroke(chunk) {
    a.inkQueue.push(chunk)
    if (a.sending) return
    a.sending = true
    const g = a.gen
    while (a.inkQueue.length && g === a.gen) {
      const first = a.inkQueue.shift()
      while (
        first.type === 'ink' &&
        a.inkQueue[0]?.id === first.id &&
        first.points.length + a.inkQueue[0].points.length <= 96
      )
        first.points.push(...a.inkQueue.shift().points)
      await send(first)
    }
    a.sending = false
  }
  return {
    room,
    panel,
    setPanel,
    notify,
    toast,
    busy,
    enter,
    local,
    touch,
    paired,
    self,
    peer,
    active,
    offline,
    send,
    clock,
    audible,
    sound,
    level,
    vol,
    hug,
    vibrate,
    setVibrate,
    input,
    setInput,
    photo,
    setPhoto,
    closeRoom,
    stroke,
    freshArt,
  }
}
