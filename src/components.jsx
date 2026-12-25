import React, { useState, useEffect, useRef } from 'react'
import { X, Camera, Download, Share2, Undo2, Eraser, Check } from 'lucide-react'
import { paint, paintInk, jewel } from './scene.js'
export function Sky({ api, landing, t }) {
  const el = useRef(null),
    wrapper = useRef(null),
    state = useRef(),
    pointer = useRef(null)

  state.current = { ...api, landing }
  useEffect(() => {
    const element = el.current,
      c = element.getContext('2d', { alpha: true }),
      media = matchMedia('(prefers-reduced-motion:reduce)')
    let quality = 2.5,
      slow = 0,
      draws = 0
    let w = 0,
      h = 0,
      r = 0,
      ratio = 1,
      id,
      a = 0,
      tilt = 0,
      target = 0,
      begin = performance.now(),
      last = 0,
      lastDraw = -100
    const resize = () => {
      let b = element.getBoundingClientRect()
      w = b.width
      h = b.height
      ratio = Math.min(devicePixelRatio, quality, 2280 / w, 1650 / h)
      r = parseFloat(getComputedStyle(wrapper.current).getPropertyValue('width')) * 0.398
      element.width = Math.round(w * ratio)
      element.height = Math.round(h * ratio)
      c.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    observer.observe(wrapper.current)
    resize()
    const move = (e) => {
      target = (e.clientX / innerWidth - 0.5) * 2
    }
    const frame = (time) => {
      id = requestAnimationFrame(frame)
      const b = state.current,
        still = media.matches
      let dt = Math.min((time - last) / 1000, 0.1)
      last = time
      let hugTime = Date.now() - b.hug
      let hug = hugTime >= 0 && hugTime < 2450 ? Math.sin((hugTime / 2450) * Math.PI) : 0
      const targetA = b.active ? 1 : 0
      const k = still ? 1 : 1 - Math.exp(-dt * (targetA ? 8.8 : 3.85))
      a += (targetA - a) * k
      if (Math.abs(a - targetA) < 0.003) a = targetA
      if (!w || !h || document.hidden || time - lastDraw < (still ? 170 : b.panel ? 82 : 15)) return
      // Lower the pixel budget only after sustained slow frames on a high-DPI screen.
      if (!still && !b.panel && ratio > 1.26 && lastDraw > 0) {
        if (time - lastDraw > 31) slow++
        if (++draws === 45) {
          if (slow > 28) {
            quality = Math.max(1.25, ratio * 0.8)
            resize()
          }
          draws = 0
          slow = 0
        }
      }
      lastDraw = time
      tilt += (target - tilt) * k
      const i = b.room?.me ?? -1
      const arr = [false, false]
      if (i >= 0) {
        arr[i] = b.local
        arr[1 - i] = !!(b.peer?.held > b.clock()) && !b.offline
      }
      paint(c, w, h, r, still ? 0 : (time - begin) / 1000, {
        join: a,
        me: i,
        down: arr,
        elapsed: b.active ? Math.max(0, (b.clock() - b.room.joined) / 1000) : time / 1000,
        tilt,
        hug,
        still,
      })
    }
    id = requestAnimationFrame(frame)
    window.addEventListener('pointermove', move)
    return () => {
      cancelAnimationFrame(id)
      observer.disconnect()
      window.removeEventListener('pointermove', move)
    }
  }, [])
  const start = (e) => {
    if (landing) {
      api.enter('solo')
      return
    }
    if (e.button !== 0 || pointer.current !== null) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    pointer.current = e.pointerId
    api.touch(true)
  }
  const stop = (e) => {
    if (pointer.current === e.pointerId) {
      pointer.current = null
      api.touch(false)
    }
  }
  return (
    <div className="orbit">
      <canvas aria-hidden ref={el} />
      <button
        ref={wrapper}
        className="target"
        aria-label={landing ? t('preview') : t('idle')}
        aria-pressed={api.local}
        onPointerDown={landing ? undefined : start}
        onPointerUp={stop}
        onPointerCancel={stop}
        onLostPointerCapture={stop}
        onContextMenu={(e) => e.preventDefault()}
        onClick={landing ? start : undefined}
        onKeyDown={(e) => {
          if (!landing && (e.key === ' ' || e.key === 'Enter')) {
            e.preventDefault()
            api.touch(true)
          }
        }}
        onKeyUp={(e) => {
          if (!landing && (e.key === ' ' || e.key === 'Enter')) {
            e.preventDefault()
            api.touch(false)
          }
        }}
        onBlur={() => {
          pointer.current = null
          api.touch(false)
        }}
      />
    </div>
  )
}
export function Dialog({ title, close, children, label, extra = '' }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d.open) d.showModal()
    return () => {
      d.close()
    }
  }, [])
  return (
    <dialog
      className={extra}
      ref={ref}
      aria-labelledby="panelTitle"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="inside">
        <div className="dlgTop">
          <h2 id="panelTitle">{title}</h2>
          <button aria-label={label} className="round tiny" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function download(url, name) {
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
}
export function Sketch({ api, t }) {
  const ref = useRef(),
    pen = useRef(null),
    history = useRef([]),
    queue = useRef([]),
    frame = useRef(),
    last = useRef(0)
  const [col, color] = useState(api.room.me)
  const colors = ['#ff7c9e', '#bc9dff', '#ffe09c', '#96f1ee', '#fff5f1']
  const paint = () => {
    const c = ref.current
    if (c) paintInk(c.getContext('2d'), c.width, api.room.drawing, history.current)
  }
  useEffect(() => {
    history.current = history.current.filter(
      (s) =>
        !api.room.drawing.some((x) => x.i === api.room.me && s.id === x.id && x.p.length >= s.p.length),
    )
    paint()
  }, [api.room.drawing])
  useEffect(
    () => () => {
      flush()
      cancelAnimationFrame(frame.current)
    },
    [],
  )
  function flush() {
    if (!queue.current.length) return
    const { id, c } = pen.current
    api.stroke({ type: 'ink', col: c, points: queue.current.splice(0), id })
    last.current = performance.now()
  }
  function start(e) {
    if (pen.current || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    pen.current = { id: Math.random().toString(36).slice(2, 13), ptr: e.pointerId, c: col, p: [] }
    history.current = history.current.slice(-41)
    history.current.push(pen.current)
    move(e)
  }
  function move(e) {
    const s = pen.current
    if (!s || s.ptr !== e.pointerId) return
    const r = ref.current.getBoundingClientRect(),
      coord = (x) => Math.min(1023, Math.max(0, Math.round((1023 * x) / r.width)))
    const x = coord(e.clientX - r.left),
      y = coord(e.clientY - r.top),
      v = (x << 10) + y
    if (v === s.p.at(-1)) return
    if (s.p.length >= 198) {
      flush()
      pen.current = { id: Math.random().toString(36).slice(2, 13), ptr: e.pointerId, c: col, p: [] }
      history.current = history.current.slice(-41)
      history.current.push(pen.current)
    }
    pen.current.p.push(v)
    queue.current.push(v)
    if (performance.now() - last.current > 67 || queue.current.length >= 50) flush()
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(paint)
  }
  function stop(e) {
    if (pen.current?.ptr !== e.pointerId) return
    flush()
    pen.current = null
    paint()
  }
  function save() {
    const g = document.createElement('canvas')
    g.width = g.height = 1080
    const c = g.getContext('2d')
    c.fillStyle = '#120d2a'
    c.fillRect(0, 0, 1080, 1080)
    c.drawImage(ref.current, 0, 0)
    download(g.toDataURL(), 'Our-drawing.png')
  }
  const action = (type) => {
    history.current = []
    api.stroke({ type })
  }
  return (
    <>
      <p className="small">{api.room.solo ? t('solo') : t('inkHint')}</p>
      <canvas
        className="sketch"
        aria-label={t('art')}
        ref={ref}
        width="1080"
        height="1080"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={stop}
        onLostPointerCapture={stop}
        onPointerCancel={stop}
      />
      <div className="palette">
        {colors.map((v, i) => (
          <button
            key={v}
            aria-label={['Rose', 'Violet', 'Gold', 'Aqua', 'White'][i]}
            style={{ backgroundColor: v }}
            aria-pressed={col === i}
            onClick={() => color(i)}
          >
            {i === col && <Check color="#251531" size={17} />}
          </button>
        ))}
      </div>
      <div className="row drawbar">
        <button className="secondary" onClick={() => action('undo')}>
          <Undo2 size={18} />
          {t('undo')}
        </button>
        <button className="secondary" onClick={() => action('clear')}>
          <Eraser size={18} />
          {t('clear')}
        </button>
        <button title={t('download')} aria-label={t('download')} className="primary" onClick={save}>
          <Download size={20} />
        </button>
      </div>
    </>
  )
}
function pic(url) {
  return new Promise((ok, no) => {
    let a = new Image()
    a.onload = () => ok(a)
    a.onerror = no
    a.src = url
  })
}
export function Keepsake({ api, t, names, days, language }) {
  const canvas = useRef(),
    input = useRef(),
    [ready, set] = useState(false)
  const r = api.room,
    pair = r.people.map((p, i) => names(i)),
    message = api.self.note || api.peer?.note
  const [image, put] = useState('')
  useEffect(() => {
    let stop = false
    set(false)
    async function draw() {
      await document.fonts.ready
      let lake = await pic('/lake.webp'),
        photo = api.photo ? await pic(api.photo) : null
      if (stop) return
      let im = canvas.current,
        c = im.getContext('2d'),
        w = 1080,
        h = 1600
      c.drawImage(
        lake,
        (lake.width - (lake.height * w) / h) / 2,
        0,
        (lake.height * w) / h,
        lake.height,
        0,
        0,
        w,
        h,
      )
      const sh = c.createLinearGradient(0, 0, 0, h)
      sh.addColorStop(0, '#100a2855')
      sh.addColorStop(0.47, '#160f230a')
      sh.addColorStop(0.75, '#140b2866')
      sh.addColorStop(1, '#08071cf0')
      c.fillStyle = sh
      c.fillRect(0, 0, w, h)
      c.textAlign = 'center'
      function text(v, y, font, col = '#fff8f0') {
        let s = 1
        c.font = font
        if (c.measureText(v).width > 910) {
          s = 910 / c.measureText(v).width
          c.font = font.replace(/(\d+)px/, (_, a) => Math.floor(Number(a) * s) + 'px')
        }
        c.fillStyle = col
        c.fillText(v, w / 2, y)
      }
      text(pair.join('  &  '), 188, '74px Romance, serif')
      text(t('together') + ' ' + t('same'), 293, 'italic 54px Romance, serif', '#ffaebb')
      if (photo) {
        const z = Math.min(775 / photo.width, 710 / photo.height),
          pw = photo.width * z,
          ph = photo.height * z
        c.save()
        c.translate(w / 2, 746)
        c.rotate(-0.035)
        c.fillStyle = '#fff3de'
        c.shadowColor = '#170816c0'
        c.shadowBlur = 43
        c.fillRect(-pw / 2 - 22, -ph / 2 - 22, pw + 44, ph + 44)
        c.shadowBlur = 0
        c.drawImage(photo, -pw / 2, -ph / 2, pw, ph)
        c.restore()
      }
      for (let side of [-1, 1]) jewel(c, 540, photo ? 1119 : 722, photo ? 83 : 306, 0.25, 1, true, side)
      if (message) {
        let pieces = []
        c.font = '46px Body, sans-serif'
        for (let token of Array.from(message)) {
          let line = pieces.at(-1) || ''
          if (!pieces.length || c.measureText(line + token).width > 924) pieces.push(token)
          else pieces[pieces.length - 1] += token
        }
        pieces.slice(0, 4).forEach((v, i) => text(v, 1273 + i * 56, '46px Body, sans-serif'))
      } else text(t('end') + '  ♥', 1368, 'italic 71px Romance, serif')
      if (days !== null)
        text(
          days + ' ' + t(days === 1 ? 'oneDay' : 'days'),
          1525,
          'bold 34px Body, sans-serif',
          '#ffe2da',
        )
      put(im.toDataURL('image/png'))
      set(true)
    }
    draw().catch(() => api.notify('error'))
    return () => {
      stop = true
    }
  }, [api.photo, pair.join(' '), message, days, language])
  async function choose(e) {
    const f = e.target.files?.[0]
    if (!f) return
    const url = URL.createObjectURL(f)
    try {
      if (f.size > 16000000 || !/^image\/(jpeg|webp|png|avif)$/i.test(f.type)) throw Error()
      const original = await pic(url),
        a = document.createElement('canvas'),
        z = Math.min(1, 1600 / Math.max(original.width, original.height))
      a.width = original.width * z
      a.height = original.height * z
      a.getContext('2d').drawImage(original, 0, 0, a.width, a.height)
      api.setPhoto(a.toDataURL('image/jpeg', 0.95))
    } catch {
      alert('Choose a JPEG, WebP, AVIF or PNG under 16 MB.')
    } finally {
      URL.revokeObjectURL(url)
      e.target.value = ''
    }
  }
  async function share() {
    try {
      const file = new File([await (await fetch(image)).blob()], 'One-Heart.png', { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] })
      download(image, 'One-Heart.png')
    } catch (e) {
      if (e.name !== 'AbortError') download(image, 'One-Heart.png')
    }
  }
  return (
    <>
      <canvas ref={canvas} hidden width="1080" height="1600" />
      {image && <img src={image} className="postcard" alt={t('moments')} />}
      <p className="small">
        {t('local')} {t('longSave')}
      </p>
      <input
        ref={input}
        hidden
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        onChange={choose}
      />
      <div className="row">
        <button
          className="secondary"
          onClick={() => (api.photo ? api.setPhoto('') : input.current.click())}
        >
          <Camera size={18} />
          {t(api.photo ? 'remove' : 'picture')}
        </button>
        <a
          className="primary savefile"
          aria-disabled={!ready}
          href={ready ? image : undefined}
          download="One-Heart.png"
        >
          <Download size={17} />
          {t('save')}
        </a>
        {navigator.share && (
          <button className="round" aria-label={t('share')} onClick={share} disabled={!ready}>
            <Share2 size={18} />
          </button>
        )}
      </div>
    </>
  )
}
