// A brilliant-cut heart with a shared, mirrored table and a bevel down the split.
// Five rings following a cubic outline form a convex crown. Each side is a
// separate 3D mesh. Positions are projected at runtime in the shared renderer.
const PI = Math.PI,
  { sin, cos, pow, max, min, abs } = Math
const points = [
  [0, -0.445],
  [0.179, -0.724],
  [0.405, -0.862],
  [0.636, -0.824],
  [0.844, -0.685],
  [0.963, -0.47],
  [0.982, -0.218],
  [0.919, 0.022],
  [0.801, 0.207],
  [0.62, 0.411],
  [0.436, 0.599],
  [0.225, 0.797],
  [0, 1.003],
]
const P = points.map(([x, y]) => [x, y - 0.052])
const unit = (v) => {
  let m = Math.hypot(...v) || 1
  return v.map((x) => x / m)
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const sub = (a, b) => a.map((x, i) => x - b[i])
const normal = (u, v) =>
  unit([u[1] * v[2] - v[1] * u[2], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - v[0] * u[1]])
function build() {
  const verts = [],
    faces = [],
    rings = []
  let n = 2504
  function rand() {
    n = (n * 16807) % 2147483647
    return n / 2147483647
  }
  // The crown, the polished rim, the table and the long triangular facets.
  for (let [level, scale, z, bias] of [
    [0, 1, 0, 0],
    [1, 0.94, 0.105, 0.004],
    [2, 0.73, 0.326, 0.11],
    [3, 0.43, 0.44, -0.16],
    [4, 0.14, 0.5, 0.065],
  ]) {
    let ids = []
    for (let i = 0; i < P.length; i++) {
      let [x, y] = P[i],
        next = P[Math.min(P.length - 1, Math.max(0, i + (bias > 0 ? 1 : -1)))]
      let f = i && i < P.length - 1 ? abs(bias) : 0,
        r = scale + (level >= 2 ? (rand() - 0.5) * 0.08 : 0)
      x = (x * (1 - f) + f * next[0]) * r + 0.43 * (1 - r)
      y = (y * (1 - f) + f * next[1]) * r - 0.223 * (1 - r)
      if (level > 0 && i === P.length - 1) {
        x = 0.035 + level * 0.017
        y = P[i][1] - (1 - r) * 1.53
      }
      if (level > 0 && i === 0) {
        x = 0.026 + 0.014 * level
        y = P[i][1] + (1 - r) * 0.68
      }
      if (level >= 3 && i > 8) {
        x += 0.053
        y += 0.048
      }
      ids.push(verts.length)
      verts.push([x, y, z + (level >= 2 ? (rand() - 0.5) * 0.078 : 0)])
    }
    rings.push(ids)
  }
  const add = (a, b, c, k) => {
    const A = verts[a],
      B = verts[b],
      C = verts[c],
      n = normal(sub(B, A), sub(C, A))
    faces.push({
      ids: [a, b, c],
      n: n[2] < 0 ? n.map((t) => -t) : n,
      k,
      v: rand(),
      s: rand(),
      y: (A[1] + B[1] + C[1]) / 3,
      x: (A[0] + B[0] + C[0]) / 3,
    })
  }
  for (let k = 0; k < rings.length - 1; k++) {
    const a = rings[k],
      b = rings[k + 1]
    for (let j = 0; j < a.length; j++) {
      const l = (j + 1) % a.length
      if ((j + k) % 3) {
        add(a[j], a[l], b[j], k)
        add(b[j], a[l], b[l], k)
      } else {
        add(a[j], b[l], b[j], k)
        add(a[j], a[l], b[l], k)
      }
    }
  }
  const center = verts.length
  verts.push([0.415, -0.225, 0.517])
  for (let j = 0; j < 13; j++) add(rings[4][j], rings[4][(j + 1) % 13], center, 4)
  return { verts, faces, rings }
}
const mesh = build()
const pink = [
  [68, 3, 39],
  [148, 10, 65],
  [220, 20, 81],
  [255, 58, 114],
  [255, 119, 163],
  [255, 191, 203],
  [255, 246, 227],
]
const violet = [
  [44, 10, 87],
  [82, 27, 150],
  [124, 56, 215],
  [160, 99, 254],
  [189, 147, 255],
  [224, 195, 255],
  [255, 245, 255],
]
function tint(c, n) {
  let a = min(5.999, max(0, n * 6)),
    i = Math.floor(a),
    f = a - i
  return 'rgb(' + c[i].map((v, k) => Math.round(v + (c[i + 1][k] - v) * f)).join(',') + ')'
}
export function face(ctx, side, r, t, joined, light, tilt = 0) {
  const { faces, verts } = mesh
  ctx.save()
  ctx.scale(side * r, r)
  const pitch = 0.075 * sin(0.78 * t + 0.43) + 0.032,
    yaw = -0.12 * (1 - joined) + side * (0.096 * sin(t * 0.64) + tilt * 0.106)
  const rotate = ([x, y, z]) => {
    let a = cos(yaw) * x + sin(yaw) * z,
      b = -sin(yaw) * x + cos(yaw) * z
    return [a, cos(pitch) * y - sin(pitch) * b, sin(pitch) * y + cos(pitch) * b]
  }
  const pp = verts.map(([x, y, z]) => {
    let [a, b, c] = rotate([x - 0.41, y, z])
    return [x === 0 ? 0 : (a + 0.41) * (1 + c * 0.046), (x === 0 ? y : b * (1 + c * 0.046)) * 0.93, c]
  })
  const table = side < 0 ? pink : violet,
    L = unit([-0.38 * side + 0.45 * sin(t * 0.95), -0.95, 0.69]),
    highlight = unit([side * 0.33, -0.635 + 0.1 * cos(t), 0.76])
  const poly = (ids) => {
    ctx.beginPath()
    ids.forEach((i, k) => {
      let p = pp[i]
      if (k) ctx.lineTo(p[0], p[1])
      else ctx.moveTo(p[0], p[1])
    })
    ctx.closePath()
  }
  ctx.lineJoin = 'round'
  poly(mesh.rings[0])
  ctx.fillStyle = tint(table, 0.34)
  ctx.fill()
  for (let f of faces) {
    const n = rotate(f.n),
      dotl = max(0, dot(n, L)),
      v = pow(max(0, dot(n, highlight)), 29)
    let ref = 0.5 + 0.5 * sin(n[0] * 10 + n[1] * 3.2 + 1.6 * sin(t * 0.82 + f.y * 2) + f.s * 4)
    let a =
      0.02 + f.v * 0.31 + 0.252 * dotl + 0.19 * ref + 0.38 * v + light * 0.085 + 0.06 * (1 - f.k / 4)
    if (f.k === 0) a = 0.58 + 0.32 * f.v + 0.1 * sin(n[1] + t)
    if (f.y > 0.3) a += 0.08 * ref
    const spread = 0.068 + 0.283 * f.s
    let p = pp[f.ids[0]],
      q = pp[f.ids[2]],
      h = ctx.createLinearGradient(p[0], p[1], q[0], q[1])
    h.addColorStop(0, tint(table, a + spread * 0.7))
    h.addColorStop(1, tint(table, a - spread * 0.69))
    poly(f.ids)
    ctx.fillStyle = h
    ctx.fill()
    ctx.lineWidth = 0.0064
    ctx.strokeStyle = h
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,223,243,' + (0.09 + 0.27 * ref) + ')'
    ctx.lineWidth = 0.0028
    ctx.stroke()
  }
  let edge = ctx.createLinearGradient(0, -0.95, 0.45, 0.785)
  edge.addColorStop(0, '#fff7f1')
  edge.addColorStop(0.43, side < 0 ? '#ff9fc8' : '#e3c6ff')
  edge.addColorStop(1, '#fff4e2')
  poly(mesh.rings[0])
  ctx.strokeStyle = edge
  ctx.lineWidth = 0.008
  ctx.stroke()
  ctx.clip()
  let v = ctx.createLinearGradient(0, -0.9, 0.23, 0.89)
  v.addColorStop(0, '#ffefe665')
  v.addColorStop(0.25, '#fff0fd11')
  v.addColorStop(0.7, '#2303200c')
  v.addColorStop(1, '#f99cff63')
  ctx.fillStyle = v
  ctx.fillRect(-0.2, -1.3, 1.65, 2.65)
  for (let i of [2, 4, 6, 9, 11]) {
    const [x, y] = pp[i]
    let q = 0.035 + 0.022 * (1 + sin(t * 1.36 + i * 33 + side))
    let a = ctx.createRadialGradient(x, y, 0, x, y, q * 2.7)
    a.addColorStop(0, '#fff6f4fd')
    a.addColorStop(1, '#ffe6e000')
    ctx.fillStyle = a
    ctx.fillRect(x - q * 3, y - q * 3, q * 6, q * 6)
  }
  ctx.restore()
}
