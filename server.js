import http from 'node:http'
import { respond } from './handler.js'

const port = process.env.PORT || 7100

http.createServer(async (req, res) => {
  const proto = req.headers['x-forwarded-proto']?.split(',')[0] || 'http'
  const host = req.headers['x-forwarded-host']?.split(',')[0] || req.headers.host
  const { status, headers, text, body } = await respond(req.method, req.url.split('?')[0], process.env.TRAKT_CLIENT_ID, `${proto}://${host}`)
  res.writeHead(status, headers)
  res.end(body ?? text)
}).listen(port, () => console.log(`http://localhost:${port}/manifest.json`))
