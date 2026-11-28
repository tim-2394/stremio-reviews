import { slugFor, reviewsFor, toStreams } from './letterboxd.js'
import * as trakt from './trakt.js'

export const manifest = {
  id: 'community.letterboxd.comments',
  version: '0.1.0',
  name: 'Reviews & Comments',
  description: 'Movies: Letterboxd reviews. Series/episodes: Trakt comments. Shown in the stream list; click a row to open it.',
  resources: ['stream'],
  types: ['movie', 'series'],
  idPrefixes: ['tt'],
  catalogs: [],
}

// returns { code, body } for a request path; traktKey may be undefined
export async function handle(path, traktKey) {
  if (path === '/manifest.json') return { code: 200, body: manifest }
  const sm = path.match(/^\/stream\/series\/(tt\d+(?::\d+:\d+)?)\.json$/)
  if (sm) {
    if (!traktKey) { console.error('TRAKT_CLIENT_ID not set'); return { code: 200, body: { streams: [] } } }
    try { return { code: 200, body: { streams: trakt.toStreams(await trakt.commentsFor(sm[1], traktKey)), cacheMaxAge: 3600 } } }
    catch (e) { console.error(sm[1], e.message); return { code: 200, body: { streams: [] } } }
  }
  const m = path.match(/^\/stream\/movie\/(tt\d+)\.json$/)
  if (!m) return { code: 404, body: { error: 'not found' } }
  try {
    const slug = await slugFor(m[1])
    if (!slug) return { code: 200, body: { streams: [] } }
    return { code: 200, body: { streams: toStreams(await reviewsFor(slug)), cacheMaxAge: 3600 } }
  } catch (e) {
    console.error(m[1], e.message)
    return { code: 200, body: { streams: [] } }
  }
}
