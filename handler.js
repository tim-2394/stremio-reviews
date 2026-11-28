import { slugFor, reviewsFor, toStreams } from './letterboxd.js'
import * as trakt from './trakt.js'
import { parseRoute } from './config.js'
import { configurePage } from './configure.js'
import { LOGO_PNG } from './logo.js'

export const manifest = {
  id: 'community.letterboxd.comments',
  version: '0.1.1',
  name: 'Reviews & Comments',
  description: 'Movies: Letterboxd reviews. Series/episodes: Trakt comments. Shown in the stream list; click a row to open it.',
  behaviorHints: { configurable: true },
  resources: ['stream'],
  types: ['movie', 'series'],
  idPrefixes: ['tt'],
  catalogs: [],
  // ownership proof issued by stremio-addons.net after submitting the addon
  stremioAddonsConfig: {
    issuer: 'https://stremio-addons.net',
    signature:
      'eyJhbGciOiJkaXIiLCJlbmMiOiJBMTI4Q0JDLUhTMjU2In0..vBPe6Kuih9VAgRSEoogLSA.uwjDh4nMVmOBJXVm-KC01TJwbxx_57fqPPbB_CCW88bc7iT8GqgQqabIVlteWEGxlr8sCtU4k3wVjNPluwr2GCzhlZcuR6YV4emk-mK1UUWu1uBowA_6wdwnr-tfU4LP.5MxnNaXVVtRXVrWGbjrcOw',
  },
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Content-Type': 'application/json',
}
const LONG = 'public, s-maxage=21600, stale-while-revalidate=86400'
const SHORT = 'public, s-maxage=30'

// raw URL pathname (still percent-encoded) -> { status, headers, text }. Never throws.
export async function respond(method, rawPath, traktKey, origin = '') {
  if (method === 'OPTIONS') return { status: 204, headers: CORS, text: '' }
  let r
  try {
    const path = decodeURIComponent(rawPath)
    const { config, rest } = parseRoute(path)
    if (rest === '/logo.png') {
      return { status: 200, headers: { 'Content-Type': 'image/png', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=604800' }, body: LOGO_PNG }
    }
    if (rest === '/' || rest === '/configure') {
      return { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }, text: configurePage(safeOrigin(origin), config) }
    }
    r = await handle(rest, config.trakt || traktKey, { ...config, origin: safeOrigin(origin) })
  }
  catch (e) { r = { code: e instanceof URIError ? 400 : 500, body: { error: 'bad request' } } }
  const cache = r.code === 200 && (r.body.streams?.length || r.body.id === manifest.id) ? LONG : SHORT
  return { status: r.code, headers: { ...CORS, 'Cache-Control': cache }, text: JSON.stringify(r.body) }
}

const safeOrigin = o => (/^https?:\/\/[A-Za-z0-9.:-]+$/.test(o) ? o : '')

// returns { code, body } for a decoded, config-free request path; traktKey may be undefined
export async function handle(path, traktKey, opts = {}) {
  if (path === '/manifest.json') return { code: 200, body: opts.origin ? { ...manifest, logo: opts.origin + '/logo.png' } : manifest }
  const sm = path.match(/^\/stream\/series\/(tt\d+(?::\d+:\d+)?)\.json$/)
  if (sm) {
    if (!traktKey) { console.error('TRAKT_CLIENT_ID not set'); return { code: 200, body: { streams: [] } } }
    try { return { code: 200, body: { streams: trakt.toStreams(await trakt.commentsFor(sm[1], traktKey), opts), cacheMaxAge: 3600 } } }
    catch (e) { console.error(sm[1], e.message); return { code: 200, body: { streams: [] } } }
  }
  const m = path.match(/^\/stream\/movie\/(tt\d+)\.json$/)
  if (!m) return { code: 404, body: { error: 'not found' } }
  try {
    const slug = await slugFor(m[1])
    if (!slug) return { code: 200, body: { streams: [] } }
    return { code: 200, body: { streams: toStreams(await reviewsFor(slug), opts), cacheMaxAge: 3600 } }
  } catch (e) {
    console.error(m[1], e.message)
    return { code: 200, body: { streams: [] } }
  }
}
