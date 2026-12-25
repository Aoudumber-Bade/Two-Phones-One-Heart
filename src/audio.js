// Two original 8-bar parts. All times use the room's wall clock. Audio output
// is optional per listener. We never infer a real pulse from the device.
import settings from './config.js'
const notes = [
  [
    [48, 55, 62, 64, 67],
    [45, 52, 57, 60, 64],
    [41, 48, 57, 60, 65],
    [43, 50, 55, 59, 62],
  ],
  [
    [50, 57, 62, 65, 69],
    [46, 53, 58, 62, 65],
    [43, 50, 55, 58, 62],
    [45, 52, 57, 61, 64],
  ],
]
export class Player {
  constructor() {
    this.clock = () => Date.now()
    this.song = null
    this.vol = settings.volume
    this.lastBeat = -1
  }
  enable() {
    try {
      this.ctx ??= new (window.AudioContext || window.webkitAudioContext)()
      if (!this.out) {
        this.out = this.ctx.createGain()
        this.out.connect(this.ctx.destination)
        this.out.gain.value = this.vol
        this.echo = this.ctx.createDelay()
        this.echo.delayTime.value = 0.347
        let g = this.ctx.createGain()
        g.gain.value = 0.14
        this.echo.connect(g)
        g.connect(this.out)
        this.timer = setInterval(() => this.tick(), 55)
      }
      this.ctx.resume().catch(() => {})
      return true
    } catch {
      return false
    }
  }
  volume(v) {
    this.vol = v
    if (this.out) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.04)
  }
  sound(hz, at, len, gain, kind = 'sine', song = false) {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running' || !this.vol) return
    const env = ctx.createGain(),
      o = ctx.createOscillator(),
      t = ctx.currentTime + Math.max(0.002, at)
    o.type = kind
    o.frequency.setValueAtTime(hz, t)
    if (hz < 110 && !song) o.frequency.exponentialRampToValueAtTime(hz * 0.68, t + 0.11)
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.019, len * 0.095))
    env.gain.exponentialRampToValueAtTime(0.0001, t + len)
    o.connect(env)
    env.connect(song ? this.bus : this.out)
    if (hz > 240 && !song) env.connect(this.echo)
    o.start(t)
    o.stop(t + len + 0.02)
  }
  cue(hug = false) {
    ;[523.25, 659.25, 783.99, 1046.5].forEach((n, i) =>
      this.sound(n * (hug ? 0.75 : 1), 0.085 * i, 0.78, 0.108),
    )
  }
  sync(m) {
    if (
      !this.ctx ||
      !m ||
      (this.song && m.index === this.song.index && m.start === this.song.start && m.on === this.song.on)
    )
      return
    if (this.bus) {
      this.bus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.045)
      const b = this.bus
      setTimeout(() => b.disconnect(), 520)
    }
    this.bus = this.ctx.createGain()
    this.bus.connect(this.out)
    this.song = m
    this.last = -1
    this.tick()
  }
  tick() {
    const m = this.song
    if (!m?.on || this.ctx?.state !== 'running') return
    const ms = this.clock() - m.start + m.phase
    for (let i = Math.max(0, Math.ceil((ms - 35) / 250)); i <= (ms + 170) / 250; i++) {
      if (i <= this.last || i * 250 < m.phase) continue
      this.last = i
      const j = i % 8,
        part = notes[m.index][Math.floor(i / 8) % 4],
        n = part[(m.index ? [0, 3, 1, 2, 4, 1, 3, 1] : [0, 2, 3, 1, 4, 2, 3, 2])[j]]
      const hz = (x) => 440 * 2 ** ((x - 69) / 12),
        dt = (i * 250 - ms) / 1000
      this.sound(hz(n), dt, j === 0 ? 2.42 : 1.42, j % 2 ? 0.053 : 0.094, 'sine', true)
      this.sound(hz(n + 12), dt, 0.47, 0.014, 'triangle', true)
      if (j === 0 || j === 4) {
        let key = part[2 + [1, 2, 1, 0, 2, 1, 2, 0, 0, 1, 1, 2, 2, 0, 1, 2][Math.floor(i / 4) % 16]] + 12
        this.sound(hz(key), dt, 1.9, 0.06, 'sine', true)
        this.sound(hz(key + 12), dt, 0.56, 0.012, 'sine', true)
      }
    }
  }
  beat() {
    this.sound(86, 0, 0.23, 0.37)
    this.sound(72, 0.215, 0.26, 0.26)
  }
  destroy() {
    clearInterval(this.timer)
    if (this.ctx) this.ctx.close()
  }
}
