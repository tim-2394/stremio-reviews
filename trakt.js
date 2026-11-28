import { cached as cachedIn } from './letterboxd.js'

const API = 'https://api.trakt.tv'
const TTL = 3600e3
const cache = new Map()
const cached = (key, load) => cachedIn(cache, key, TTL, load)

async function get(path, key) {
  const r = await fetch(API + path, {
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'stremio-reviews/0.1 (+https://github.com/tim-2394/stremio-reviews)',
      'trakt-api-version': '2',
      'trakt-api-key': key,
    },
    signal: AbortSignal.timeout(5000),
  })
  if (r.status === 404) return null
  if (!r.ok) throw new Error('trakt ' + r.status + ' ' + path)
  return r.json()
}

// Stremio series id: tt1234567:season:episode
export async function commentsFor(stremioId, key) {
  const [imdb, season, episode] = stremioId.split(':')
  return cached(stremioId, async () => {
    const found = await get(`/search/imdb/${imdb}?type=show`, key)
    const slug = found?.[0]?.show?.ids?.slug
    if (!slug) return []
    const base = season && episode ? `/shows/${slug}/seasons/${season}/episodes/${episode}` : `/shows/${slug}`
    const list = await get(`${base}/comments/likes?limit=15`, key)
    return (list || []).map(c => ({ ...c, slug, season, episode }))
  })
}

export function toStreams(comments, { max = 12, spoilers = 'hide' } = {}) {
  return comments
    .filter(c => c.comment && !c.parent_id)
    .slice(0, max)
    .map(c => {
      const stars = c.user_rating ? `${c.user_rating}/10` : ''
      const head = [stars, c.likes ? `♥ ${c.likes}` : ''].filter(Boolean).join(' ')
      const user = c.user?.name || c.user?.username || 'anon'
      const url = c.season && c.episode
        ? `https://trakt.tv/shows/${c.slug}/seasons/${c.season}/episodes/${c.episode}#comment-${c.id}`
        : `https://trakt.tv/shows/${c.slug}#comment-${c.id}`
      return {
        name: `Trakt\n${user}${head ? ' ' + head : ''}`,
        description: (c.spoiler && spoilers === 'hide' ? '⚠ spoilers hidden — tap to read on Trakt' : c.comment)
          + (c.replies ? `\n💬 ${c.replies}` : ''),
        externalUrl: url,
        behaviorHints: { notWebReady: true },
      }
    })
}
