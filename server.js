import http from 'node:http'
import { respond } from './handler.js'

const port = process.env.PORT || 7100

http.createServer(async (req, res) => {
  const { status, headers, text } = await respond(req.method, req.url.split('?')[0], process.env.TRAKT_CLIENT_ID)
  res.writeHead(status, headers)
  res.end(text)
}).listen(port, () => console.log(`http://localhost:${port}/manifest.json`))
