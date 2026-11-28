import { handle } from './handler.js'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Content-Type': 'application/json',
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    const { code, body } = await handle(decodeURIComponent(new URL(req.url).pathname), env.TRAKT_CLIENT_ID)
    return new Response(JSON.stringify(body), { status: code, headers: cors })
  },
}
