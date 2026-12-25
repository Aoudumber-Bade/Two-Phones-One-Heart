import { face } from './diamond.js'
const { sin, cos, PI, min, max, exp, pow } = Math,
  T = 2 * PI
const mix = (a, b, t) => a + (b - a) * t,
  clamp = (n) => min(max(0, n), 1)
let seed = 9173
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const dust = Array.from({ length: 148 }, () => [rand(), rand(), rand(), rand()])
function glow(c, x, y, r, color, al = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color + 'd9')
  g.addColorStop(0.36, color + '5e')
  g.addColorStop(1, color + '00')
  c.save()
  c.globalAlpha *= al
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
  c.restore()
}
function star(c, x, y, r, a, col) {
  c.save()
  c.globalAlpha *= a
  c.translate(x, y)
  c.fillStyle = col
  c.beginPath()
  c.moveTo(0, -r)
  c.bezierCurveTo(0.1 * r, -0.15 * r, 0.04 * r, -0.1 * r, 0.71 * r, 0)
  c.bezierCurveTo(0.08 * r, 0.08 * r, 0.05 * r, 0.1 * r, 0, r)
  c.bezierCurveTo(-0.08 * r, 0.11 * r, -0.05 * r, 0.09 * r, -0.71 * r, 0)
  c.bezierCurveTo(-0.08 * r, -0.1 * r, -0.11 * r, -0.1 * r, 0, -r)
  c.fill()
  c.restore()
}
export const pulse = (t) => {
  let f = ((t % 1.02) + 1.02) % 1.02
  return exp(-(((f - 0.12) / 0.069) ** 2)) + 0.54 * exp(-(((f - 0.345) / 0.075) ** 2))
}
function thread(z, k, t, s, r) {
  const x = r * (0.12 + 3.8 * z),
    y =
      r *
      (sin(z * 5.55 + 0.69 * t + 1.3 * k + 0.95 * s) * (0.09 + 0.21 * z) +
        0.08 * sin(7 * z + 0.43 * t + k) +
        0.18 * z)
  return [x, y]
}
export function jewel(c, x, y, r, t, join, down, side, tilt = 0, beat = 0) {
  const light = down || join,
    color = side < 0 ? '#fb366c' : '#a258ff'
  c.save()
  c.translate(x, y)
  c.rotate(side * (1 - join) * (0.03 + 0.03 * sin(t * 1.38)))
  c.scale(1 + 0.083 * beat, 1 + 0.083 * beat)
  glow(c, side * r * 0.4, 0, r * 1.52, color, 0.49 + 0.17 * light)
  glow(c, side * r * 0.4, -r * 0.21, r * 0.91, color, 0.65 + 0.21 * light)
  face(c, side, r, t, join, light, tilt)
  for (let [a, b, f, d] of [
    [0.41, -0.86, 1.91, 0.113],
    [0.9, 0.04, 1, 0.051],
    [0.801, -0.73, 2.39, 0.086],
    [0.31, 0.609, 2.75, 0.048],
  ]) {
    let e = 0.38 + 0.6 * (sin(f + t * 1.84 + side * 4) * 0.5 + 0.5) ** 4
    glow(c, side * r * a, b * r * 0.93, r * d * 2.3, '#fff2ec', e * 0.82)
    star(c, side * r * a, b * r * 0.93, r * d * e * 1.34, e, '#fffce8')
  }
  c.restore()
}
export function paint(
  c,
  w,
  h,
  r,
  t,
  { join = 0, down = [false, false], me = -1, elapsed = 0, tilt = 0, hug = 0, still = false } = {},
) {
  const a = join,
    beat = still ? 0 : pulse(elapsed) * a
  c.clearRect(0, 0, w, h)
  const cx = w / 2,
    cy = h * 0.5 + 0.036 * r * sin(t * 1.62) * (1 - a)
  for (let s of [-1, 1]) {
    c.save()
    c.translate(cx, cy)
    c.scale(s, 1)
    const col = s < 0 ? '#ff7a9e' : '#c49cff',
      strong = down[s < 0 ? 0 : 1] || a > 0.5
    for (let k = 0; k < 4; k++) {
      c.strokeStyle = col
      c.lineWidth = k ? 0.7 : 1.15
      c.globalAlpha = (k ? 0.25 : 0.55) * (strong ? 1.3 : 0.8)
      c.beginPath()
      for (let j = 0; j <= 95; j++) {
        let [x, y] = thread(j / 95, k * 0.152, t, s, r)
        if (!j) c.moveTo(x, y)
        else c.lineTo(x, y)
      }
      c.stroke()
    }
    c.globalAlpha = 1
    for (let j = 0; j < 49; j++) {
      const [b, v, u, m] = dust[j + (s + 1) * 24]
      let z = (b + 1 - ((t * (0.038 + 0.049 * m)) % 1)) % 1,
        [x, y] = thread(z, 0.49 * u, t, s, r)
      if (x > w / 2 + 12) continue
      y += v ** 3 * sin(t * 1.3 + 124 * b) * r * 0.69
      let br = 0.46 + 0.54 * pow(cos(t * 2.78 + v * 173), 2)
      if (j % 4 === 0) glow(c, x, y, r * 0.074, col, 0.68 * br)
      if (j % 7 === 0) star(c, x, y, r * 0.046 * br, br, '#fff6ea')
      else {
        c.fillStyle = col
        c.globalAlpha = br
        c.beginPath()
        c.arc(x, y, max(0.62, r * (0.008 + 0.012 * u)), 0, T)
        c.fill()
        c.globalAlpha = 1
      }
    }
    c.restore()
  }
  for (let [v, k, u, m] of dust) {
    let x = cx + (v - 0.5) * min(w, 5.3 * r) + 0.045 * r * cos(t + m * 91),
      y = cy + (k - 0.5) * min(h, 3.41 * r) + 0.039 * r * sin(t * 1.51 + m * 29)
    const f = (0.3 + 0.7 * sin(u * 149 + t * (m + 1)) ** 2) * max(0, 1 - ((y - cy) / r / 1.82) ** 4)
    if (u > 0.91) star(c, x, y, (0.018 + 0.029 * m) * r, f, '#ffecc9')
    else {
      c.globalAlpha = f
      c.fillStyle = v > 0.5 ? '#eee1ff' : '#ffe1c9'
      c.beginPath()
      c.arc(x, y, max(0.58, r * 0.013 * m), 0, T)
      c.fill()
      c.globalAlpha = 1
    }
  }
  if (a > 0.05 || hug) {
    const rad = r * (1.14 + (0.9 * ((elapsed + 0.39) % 1.02)) / 1.02)
    c.save()
    c.translate(cx, cy)
    c.strokeStyle = '#ffd7eb'
    c.lineWidth = 1.25
    c.globalAlpha = clamp((2.04 - rad / r) * 0.6 * a + 0.14 * hug)
    c.beginPath()
    c.arc(0, 0, rad, 0, T)
    c.stroke()
    glow(c, 0, 0, r * 1.7, '#fb91df', 0.67)
    c.restore()
  }
  for (let side of [-1, 1]) {
    const i = side < 0 ? 0 : 1,
      my = me === i
    const gap = r * ((me < 0 ? 0.183 : 0.258) - (down[i] ? 0.114 : 0)) * (1 - a)
    c.save()
    if (!my && me !== -1 && !down[i] && !hug) c.globalAlpha = 0.37 + 0.63 * a
    jewel(
      c,
      cx + gap * side,
      cy + r * (0.024 * sin(t * 1.73 + side * 3.8) - 0.04 * down[i]) * (1 - a),
      r * (1 + 0.064 * down[i] * (1 - a)),
      t,
      a,
      down[i],
      side,
      tilt,
      beat,
    )
    c.restore()
  }
  if (a > 0) {
    glow(c, cx, cy, r * 0.39, '#fff4d5', a * (0.24 + 0.61 * beat))
    star(c, cx, cy, r * (0.067 + 0.145 * beat), 0.93 * a, '#fffaef')
    for (let i = 0; i < 49; i++) {
      let [v, k, u, m] = dust[i],
        p = (elapsed * (0.32 + m * 0.17) + v) % 1,
        angle = k * T
      let x = cx + r * p * 1.96 * cos(angle),
        y = cy + r * p * 1.84 * sin(angle)
      star(c, x, y, (0.01 + 0.038 * m) * r, a * (1 - p) * 0.92, '#ffeedd')
    }
  }
  if (hug) {
    for (let [v, k, u, m] of dust.slice(0, 32)) {
      let x = cx + sin(k * 71 + t) * r * (0.3 + v * 1.5),
        y = cy + r * (1.19 - ((m + t * 0.4) % 1) * 2.84)
      c.save()
      c.translate(x, y)
      c.scale(r * 0.12 * u, r * 0.12 * u)
      c.globalAlpha = hug * (0.52 + v * 0.45)
      c.beginPath()
      c.moveTo(0, 0.94)
      c.bezierCurveTo(-2, -0.37, -0.62, -1.45, 0, -0.5)
      c.bezierCurveTo(0.62, -1.45, 2, -0.37, 0, 0.94)
      c.fillStyle = k > 0.5 ? '#ffa7c6' : '#fff4d4'
      c.fill()
      c.restore()
    }
  }
}
export function paintInk(c, w, lines, extra = []) {
  const palette = ['#ff7c9e', '#bc9dff', '#ffe09c', '#96f1ee', '#fff5f1']
  c.clearRect(0, 0, w, w)
  c.save()
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.lineWidth = w * 0.0105
  for (const l of [...lines, ...extra]) {
    if (!l.p.length) continue
    c.fillStyle = c.strokeStyle = palette[l.c]
    c.beginPath()
    let p = l.p[0]
    c.moveTo(((p >> 10) * w) / 1023, ((p & 1023) * w) / 1023)
    for (const a of l.p) c.lineTo(((a >> 10) * w) / 1023, ((a & 1023) * w) / 1023)
    if (l.p.length === 1) c.lineTo(((p >> 10) * w) / 1023 + 1, ((p & 1023) * w) / 1023 + 1)
    c.stroke()
  }
  c.restore()
}
