import { respond } from './handler.js'

export default {
  async fetch(req, env) {
    const { status, headers, text } = await respond(req.method, new URL(req.url).pathname, env.TRAKT_CLIENT_ID, new URL(req.url).origin)
    return new Response(status === 204 ? null : text, { status, headers })
  },
}
