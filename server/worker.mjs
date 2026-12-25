import { ttl, maxLife, handle } from './model.mjs'
import { assets } from 'embedded:assets'
import { headers } from './policy.mjs'
export function database(db) {
  return {
    async insert(r, t) {
      let out = await db.batch([
        db.prepare('DELETE FROM hearts WHERE expires < ?').bind(t),
        db
          .prepare('INSERT OR IGNORE INTO hearts(code,revision,expires,value) VALUES(?,?,?,?)')
          .bind(r.code, r.rev, t + ttl, JSON.stringify(r)),
      ])
      return !!out[1].meta.changes
    },
    async read(k, t) {
      let row = await db
        .prepare('SELECT value FROM hearts WHERE code=? AND expires>?')
        .bind(k, t)
        .first()
      return row ? JSON.parse(row.value) : undefined
    },
    async update(r, old, t, remove) {
      const cmd = remove
        ? db.prepare('DELETE FROM hearts WHERE code=? AND revision=?').bind(r.code, old)
        : db
            .prepare('UPDATE hearts SET value=?,revision=?,expires=? WHERE code=? AND revision=?')
            .bind(JSON.stringify(r), r.rev, Math.min(t + ttl, r.born + maxLife), r.code, old)
      return !!(await cmd.run()).meta.changes
    },
  }
}
export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url),
      path = u.pathname
    if (path === '/api/room') {
      if (
        req.method !== 'POST' ||
        !req.headers.get('content-type')?.startsWith('application/json') ||
        req.headers.get('sec-fetch-site') === 'cross-site'
      )
        return new Response(null, { status: 403 })
      const len = Number(req.headers.get('content-length'))
      if (len > 6144) return new Response(null, { status: 413 })
      const raw = await req.text()
      if (raw.length > 6144) return new Response(null, { status: 413 })
      try {
        const data = JSON.parse(raw)
        const { reply } = await handle(database(env.DB), data)
        if (ctx && Math.random() < 0.008)
          ctx.waitUntil(env.DB.prepare('DELETE FROM hearts WHERE expires<?').bind(Date.now()).run())
        return Response.json(reply, { headers })
      } catch {
        return Response.json({ error: 'invalid' }, { headers })
      }
    }
    const asset = Object.hasOwn(assets, path) ? assets[path] : null
    if (!asset) return new Response('Not found', { status: 404 })
    return new Response(
      Uint8Array.from(atob(asset[1]), (c) => c.charCodeAt(0)),
      {
        headers: {
          ...headers,
          'content-type': asset[0],
          'cache-control': path === '/' ? 'private, no-cache' : 'private, max-age=600',
        },
      },
    )
  },
}
