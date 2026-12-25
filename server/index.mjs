import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Server } from 'socket.io'
import { handle, snapshot, memory } from './model.mjs'
import { headers } from './policy.mjs'
const types = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  css: 'text/css',
  woff2: 'font/woff2',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  txt: 'text/plain',
}
export const webRoot = fileURLToPath(new URL('../dist/client/', import.meta.url))
export function makeServer() {
  const store = memory(),
    limits = new Map()
  const timer = setInterval(() => {
    store.prune(Date.now())
    limits.clear()
  }, 60000)
  timer.unref()
  function allow(ip, type) {
    const key = ip + (type === 'create' ? 'c' : type === 'join' ? 'j' : 'x')
    let b = limits.get(key) || 0
    limits.set(key, b + 1)
    return b < (type === 'create' ? 25 : type === 'join' ? 75 : 2200)
  }
  const app = createServer(async (req, res) => {
    let u
    try {
      u = new URL(req.url, 'http://localhost')
    } catch {
      res.writeHead(400)
      res.end()
      return
    }
    function send(status, type, body) {
      res.writeHead(status, { ...headers, 'content-type': type })
      res.end(body)
    }
    const reply = (obj) => send(200, 'application/json', JSON.stringify(obj))
    if (u.pathname === '/api/room') {
      if (
        req.method !== 'POST' ||
        !req.headers['content-type']?.startsWith('application/json') ||
        req.headers['sec-fetch-site'] === 'cross-site'
      )
        return send(403, 'text/plain', 'Forbidden')
      try {
        let b = ''
        req.setEncoding('utf8')
        for await (let chunk of req) {
          b += chunk
          if (b.length > 6144) return send(413, 'text/plain', 'Too large')
        }
        const data = JSON.parse(b)
        if (!allow(req.socket.remoteAddress, data.type)) return reply({ error: 'limit' })
        const out = await handle(store, data)
        broadcast(out, data)
        return reply(out.reply)
      } catch {
        return reply({ error: 'invalid' })
      }
    }
    const path = u.pathname === '/' ? 'index.html' : u.pathname.slice(1)
    if (!/^(fonts\/)?[a-zA-Z0-9_.-]+$/.test(path) || !types[path.split('.').pop()])
      return send(404, 'text/plain', 'Not found')
    try {
      return send(200, types[path.split('.').pop()], await readFile(webRoot + path))
    } catch {
      return send(404, 'text/plain', 'Not found')
    }
  })
  const io = new Server(app, {
    serveClient: false,
    allowRequest: (req, cb) => {
      let ok = true
      try {
        if (req.headers.origin) ok = new URL(req.headers.origin).host === req.headers.host
      } catch {
        ok = false
      }
      cb(null, ok)
    },
    maxHttpBufferSize: 8192,
    perMessageDeflate: false,
    pingInterval: 6000,
    pingTimeout: 6500,
  })
  function broadcast(out, data) {
    if (out.closed) io.to(out.closed).emit('closed', out.closed)
    const r = out.room
    if (!r) return
    for (const id of io.sockets.adapter.rooms.get(r.code) || []) {
      const s = io.sockets.sockets.get(id)
      if (!s) continue
      const i = r.people.findIndex((p) => p && p.token === s.data.key)
      if (i < 0) {
        s.leave(r.code)
        continue
      }
      if (s.data.key !== data.token) s.emit('update', snapshot(r, i, Date.now(), s.data.last))
      s.data.last = r.drawingRev
    }
  }
  io.on('connection', (socket) => {
    socket.on('room', async (data, ack) => {
      if (typeof ack !== 'function' || !data || typeof data !== 'object') return
      if (!allow(socket.handshake.address, data.type)) return ack({ error: 'limit' })
      const out = await handle(store, data)
      if (out.reply.code && !out.reply.error) {
        const r = out.reply
        if (socket.data.code && socket.data.code !== r.code) socket.leave(socket.data.code)
        socket.data = { key: r.token || data.token, code: r.code, last: r.drawingRev }
        socket.join(r.code)
      }
      ack(out.reply)
      broadcast(out, data)
      if (data.type === 'leave' && out.reply.left) {
        socket.leave(data.code)
        socket.data = {}
      }
    })
    socket.on('disconnect', async () => {
      if (!socket.data.key) return
      const { code, key: token } = socket.data
      for (const s of io.sockets.sockets.values()) if (s.data.key === token) return
      const data = { type: 'away', code, token }
      broadcast(await handle(store, data), data)
    })
  })
  return {
    app,
    io,
    stop: () => {
      clearInterval(timer)
      io.close()
    },
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { app } = makeServer()
  const flag = (s) => (process.argv.includes(s) ? process.argv[process.argv.indexOf(s) + 1] : null)
  const port = Number(flag('--port') || process.env.PORT || 3000)
  app.listen(port, flag('--host') || process.env.HOST || '0.0.0.0', () =>
    console.log('One Heart · http://localhost:' + port),
  )
}
