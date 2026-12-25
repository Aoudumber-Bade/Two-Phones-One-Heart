import * as es from 'esbuild'
import fs from 'node:fs'
const manifest = '.openai/hosting.json'
const prod = fs.existsSync(manifest)
const dir = 'dist/client'
fs.rmSync(dir, { recursive: true, force: true })
fs.mkdirSync(dir, { recursive: true })
fs.cpSync('public', dir, { recursive: true })
const client = {
  external: ['/fonts/*', '/lake.webp'],
  entryPoints: ['src/main.jsx'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['safari16', 'chrome105', 'firefox110'],
  legalComments: 'external',
  outfile: dir + '/app.js',
  define: { __HOSTED__: 'false', 'process.env.NODE_ENV': '"production"' },
}
await es.build(client)
if (prod) {
  const output = await es.build({
    ...client,
    write: false,
    legalComments: 'inline',
    define: { ...client.define, __HOSTED__: 'true' },
  })
  const mime = {
    html: 'text/html; charset=utf-8',
    js: 'text/javascript',
    css: 'text/css',
    woff2: 'font/woff2',
    svg: 'image/svg+xml',
    webp: 'image/webp',
  }
  const embedded = {}
  for (const f of fs.readdirSync(dir, { recursive: true })) {
    const type = mime[f.split('.').pop()]
    if (!type) continue
    embedded['/' + f] = [type, fs.readFileSync(dir + '/' + f).toString('base64')]
  }
  for (const file of output.outputFiles) {
    let name = '/' + file.path.split('/').pop()
    embedded[name][1] = Buffer.from(file.contents).toString('base64')
  }
  embedded['/'] = embedded['/index.html']
  delete embedded['/index.html']
  await es.build({
    entryPoints: ['server/worker.mjs'],
    bundle: true,
    platform: 'neutral',
    minify: true,
    format: 'esm',
    outfile: 'dist/server/index.js',
    plugins: [
      {
        name: 'assets',
        setup(ctx) {
          ctx.onResolve({ filter: /^embedded:/ }, (args) => ({ path: args.path, namespace: 'embedded' }))
          ctx.onLoad({ filter: /.*/, namespace: 'embedded' }, () => ({
            contents: 'export const assets=' + JSON.stringify(embedded),
          }))
        },
      },
    ],
  })
  fs.mkdirSync('dist/.openai', { recursive: true })
  fs.copyFileSync(manifest, 'dist/' + manifest)
  fs.cpSync('drizzle', 'dist/.openai/drizzle', { recursive: true })
  if (process.env.npm_lifecycle_event === 'build') fs.rmSync(dir, { recursive: true, force: true })
}
console.log('One Heart built')
