const API = 'https://api.trakt.tv'
const TTL = 3600e3
const cache = new Map()

function cached(key, load) {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.t < TTL) return hit.p
  const p = load().catch(e => { cache.delete(key); throw e })
  cache.set(key, { t: Date.now(), p })
  return p
}

async function get(path, key) {
  const r = await fetch(API + path, {
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'stremio-letterboxd-comments/0.1',
      'trakt-api-version': '2',
      'trakt-api-key': key,
    },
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

export function toStreams(comments) {
  return comments
    .filter(c => c.comment && !c.parent_id)
    .map(c => {
      const stars = c.user_rating ? `${c.user_rating}/10` : ''
      const head = [stars, c.likes ? `♥ ${c.likes}` : ''].filter(Boolean).join(' ')
      const user = c.user?.name || c.user?.username || 'anon'
      const url = c.season && c.episode
        ? `https://trakt.tv/shows/${c.slug}/seasons/${c.season}/episodes/${c.episode}#comment-${c.id}`
        : `https://trakt.tv/shows/${c.slug}#comment-${c.id}`
      return {
        name: `Trakt\n${user}${head ? ' ' + head : ''}`,
        description: (c.spoiler ? '⚠ spoilers hidden — tap to read on Trakt' : c.comment)
          + (c.replies ? `\n💬 ${c.replies}` : ''),
        externalUrl: url,
        behaviorHints: { notWebReady: true },
      }
    })
}
