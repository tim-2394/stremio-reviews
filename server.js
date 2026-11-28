import http from 'node:http'
import { handle } from './handler.js'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Content-Type': 'application/json',
}

http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end() }
  const { code, body } = await handle(decodeURIComponent(req.url.split('?')[0]), process.env.TRAKT_CLIENT_ID)
  const hit = body.streams?.length || body.name
  const cc = code === 200 && hit ? 'public, s-maxage=21600, stale-while-revalidate=86400' : 'public, s-maxage=30'
  res.writeHead(code, { ...cors, 'Cache-Control': cc })
  res.end(JSON.stringify(body))
}).listen(process.env.PORT || 7100, () => console.log('http://localhost:' + (process.env.PORT || 7100) + '/manifest.json'))
