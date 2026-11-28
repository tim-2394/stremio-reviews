import * as cheerio from 'cheerio'

const UA = 'stremio-reviews/0.1 (+https://github.com/tim-2394/stremio-reviews)'
const slugCache = new Map()
const pageCache = new Map()
const SLUG_TTL = 30 * 24 * 3600e3
const PAGE_TTL = 6 * 3600e3

const MAX_ENTRIES = 500

export function cached(map, key, ttl, load) {
  const hit = map.get(key)
  if (hit && Date.now() - hit.t < ttl) return hit.p
  const p = load().catch(e => { map.delete(key); throw e })
  map.delete(key)
  map.set(key, { t: Date.now(), p })
  while (map.size > MAX_ENTRIES) map.delete(map.keys().next().value) // evict oldest
  return p
}

const get = (url, headers = {}, ms = 4000) =>
  fetch(url, { headers: { 'User-Agent': UA, ...headers }, signal: AbortSignal.timeout(ms) })

// Letterboxd film page html (null on 404). Holds the popular reviews too.
function pageFor(slug) {
  return cached(pageCache, slug, PAGE_TTL, async () => {
    const r = await get(`https://letterboxd.com/film/${slug}/`, {}, 5000)
    if (r.status === 404) return null
    if (!r.ok) throw new Error('letterboxd ' + r.status)
    return r.text()
  })
}

export const slugify = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/['\u2019.]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

// Guess slug from Cinemeta title/year, verify the page links the same IMDb id.
async function guessSlug(imdbId) {
  const r = await get(`https://v3-cinemeta.strem.io/meta/movie/${imdbId}.json`, {}, 3000)
  if (!r.ok) throw new Error('cinemeta ' + r.status)
  const { meta } = await r.json()
  if (!meta?.name) throw new Error('no title')
  const base = slugify(meta.name)
  const year = String(meta.year || meta.releaseInfo || '').slice(0, 4)
  for (const c of [base, year && `${base}-${year}`].filter(Boolean)) {
    const html = await pageFor(c)
    if (html && new RegExp(`imdb\\.com/title/${imdbId}(?!\\d)`).test(html)) return c
  }
  throw new Error('no match')
}

// Wikidata: imdb (P345) -> letterboxd slug (P6127). Accurate but occasionally slow.
async function wikidataSlug(imdbId) {
  const q = `SELECT ?l WHERE { ?f wdt:P345 "${imdbId}"; wdt:P6127 ?l } LIMIT 1`
  const r = await get('https://query.wikidata.org/sparql?query=' + encodeURIComponent(q), { Accept: 'application/json' }, 3000)
  if (!r.ok) throw new Error('wikidata ' + r.status)
  const slug = (await r.json()).results.bindings[0]?.l.value
  if (!slug) throw new Error('not in wikidata')
  return slug
}

// first one to succeed wins
export function slugFor(imdbId) {
  return cached(slugCache, imdbId, SLUG_TTL, () =>
    Promise.any([guessSlug(imdbId), wikidataSlug(imdbId)]).catch(() => { throw new Error('no letterboxd slug for ' + imdbId) }))
}

export function parseReviews(html, slug) {
  const $ = cheerio.load(html)
  const out = []
  $('.js-popular-reviews article.production-viewing').each((_, el) => {
    const a = $(el)
    const body = a.find('.js-review-body')
    const text = body.find('p').map((_, p) => $(p).text().trim()).get().filter(Boolean).join('\n\n')
    if (!text) return
    const user = a.attr('data-person')
    if (!user) return
    const id = a.attr('data-viewing-id')
    out.push({
      user,
      name: a.find('.displayname').first().text().trim() || user,
      rating: a.find('.inline-rating svg').first().attr('aria-label') || '',
      liked: a.find('.inline-liked').length > 0,
      comments: parseInt(a.find('.metadata .label').first().text(), 10) || 0,
      spoiler: a.find('.js-spoiler-container').length > 0,
      text,
      url: `https://letterboxd.com/${user}/film/${slug}/`,
      id,
    })
  })
  return out
}

export async function reviewsFor(slug) {
  const html = await pageFor(slug)
  return html ? parseReviews(html, slug) : []
}

export function toStreams(reviews, { max = 12, spoilers = 'hide' } = {}) {
  return reviews.slice(0, max).map(r => {
    const head = [r.rating, r.liked ? '♥' : ''].filter(Boolean).join(' ')
    const text = r.spoiler && spoilers === 'hide' ? '⚠ spoilers hidden — tap to read on Letterboxd' : r.text
    return {
      name: `Letterboxd\n${r.name}${head ? ' ' + head : ''}`,
      description: text + (r.comments ? `\n💬 ${r.comments}` : ''),
      externalUrl: r.url,
      behaviorHints: { notWebReady: true },
    }
  })
}
