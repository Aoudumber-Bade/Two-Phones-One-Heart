import './build.mjs'
import { makeServer } from '../server/index.mjs'
const arg = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null)
const port = Number(arg('--port') || process.env.PORT || 3000)
makeServer().app.listen(port, arg('--host') || '0.0.0.0', () =>
  console.log('Local: http://localhost:' + port + '/'),
)
