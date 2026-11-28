import test from 'node:test'
import assert from 'node:assert/strict'
import { parseReviews, toStreams, slugify } from './letterboxd.js'
import { toStreams as traktStreams } from './trakt.js'
import { handle, respond } from './handler.js'
import { cached } from './letterboxd.js'
import { parseRoute, encodeConfig, normalizeConfig } from './config.js'

const article = (id, user, name, { rating = '★★★★', liked = true, spoiler = false, body = 'Great.', comments = 3 } = {}) => `
<article class="production-viewing -viewing js-production-viewing" data-viewing-id="${id}" data-person="${user}">
  <strong class="displayname">${name}</strong>
  <span class="inline-rating"><svg aria-label="${rating}"></svg></span>
  ${liked ? '<svg class="inline-liked"></svg>' : ''}
  <a href="/${user}/film/x/#comments" class="metadata"><span class="label">${comments}</span></a>
  ${spoiler ? '<p class="body-text js-spoiler-container">spoilers</p>' : ''}
  <div class="body-text js-review-body"><p>${body}</p></div>
</article>`
const page = `<section class="js-popular-reviews">${article(1, 'ann', 'Ann')}${article(2, 'bob', 'Bob', { spoiler: true, liked: false, comments: 0 })}</section>
<article class="production-viewing" data-person="outside"><div class="js-review-body"><p>not popular</p></div></article>`

test('parseReviews reads only popular reviews', () => {
  const r = parseReviews(page, 'x')
  assert.equal(r.length, 2)
  assert.deepEqual([r[0].name, r[0].rating, r[0].liked, r[0].comments, r[0].spoiler], ['Ann', '★★★★', true, 3, false])
  assert.equal(r[0].url, 'https://letterboxd.com/ann/film/x/')
  assert.equal(r[1].spoiler, true)
})

test('letterboxd toStreams hides spoilers and links to the review', () => {
  const s = toStreams(parseReviews(page, 'x'))
  assert.match(s[0].name, /Ann ★★★★ ♥/)
  assert.equal(s[0].description, 'Great.\n💬 3')
  assert.match(s[1].description, /spoilers hidden/)
  assert.ok(s.every(x => x.externalUrl.startsWith('https://letterboxd.com/')))
})

test('slugify matches Letterboxd style', () => {
  assert.equal(slugify('Amélie'), 'amelie')
  assert.equal(slugify("Schindler's List"), 'schindlers-list')
  assert.equal(slugify('Fast & Furious'), 'fast-and-furious')
  assert.equal(slugify('WALL·E'), 'wall-e')
})

test('trakt toStreams skips replies, hides spoilers', () => {
  const s = traktStreams([
    { id: 1, comment: 'hi', user_rating: 9, likes: 4, replies: 2, user: { username: 'a' }, slug: 'show', season: '1', episode: '2' },
    { id: 2, comment: 'reply', parent_id: 1, user: { username: 'b' }, slug: 'show' },
    { id: 3, comment: 'secret', spoiler: true, user: { name: 'C' }, slug: 'show' },
  ])
  assert.equal(s.length, 2)
  assert.match(s[0].name, /a 9\/10 ♥ 4/)
  assert.match(s[0].externalUrl, /seasons\/1\/episodes\/2#comment-1/)
  assert.match(s[1].description, /spoilers hidden/)
})

test('handler routes and degrades gracefully', async () => {
  assert.equal((await handle('/manifest.json')).body.types.join(), 'movie,series')
  assert.equal((await handle('/nope')).code, 404)
  assert.deepEqual((await handle('/stream/series/tt1:1:1.json', undefined)).body, { streams: [] })
})

test('respond survives malformed paths and sets cache headers', async () => {
  const bad = await respond('GET', '/%E0%A4%A')
  assert.equal(bad.status, 400)
  const ok = await respond('GET', '/manifest.json')
  assert.match(ok.headers['Cache-Control'], /s-maxage=21600/)
  assert.equal((await respond('OPTIONS', '/x')).status, 204)
  assert.match((await respond('GET', '/stream/series/tt1:1:1.json')).headers['Cache-Control'], /s-maxage=30$/)
})

test('cached drops failures and evicts oldest entries', async () => {
  const m = new Map()
  await assert.rejects(cached(m, 'a', 1000, async () => { throw new Error('x') }))
  assert.equal(m.has('a'), false)
  for (let i = 0; i < 600; i++) await cached(m, i, 1000, async () => i)
  assert.ok(m.size <= 500)
})

test('config route: parse, clamp, ignore garbage', () => {
  const seg = encodeConfig({ trakt: 'abcdefghijklmnop1234', max: 99, spoilers: 'show' })
  const r = parseRoute(`/${seg}/stream/movie/tt1.json`)
  assert.deepEqual(r.config, { max: 15, spoilers: 'show', trakt: 'abcdefghijklmnop1234' })
  assert.equal(r.rest, '/stream/movie/tt1.json')
  assert.equal(parseRoute('/manifest.json').rest, '/manifest.json')
  assert.equal(parseRoute('/stream/movie/tt1.json').rest, '/stream/movie/tt1.json')
  assert.deepEqual(parseRoute('/notbase64!!/manifest.json').config, normalizeConfig())
  assert.equal(normalizeConfig({ trakt: 'bad key' }).trakt, undefined)
})

test('options apply: max rows and spoilers shown', () => {
  const reviews = parseReviews(page, 'x')
  assert.equal(toStreams(reviews, { max: 1 }).length, 1)
  assert.doesNotMatch(toStreams(reviews, { spoilers: 'show' })[1].description, /hidden/)
})

test('configure page served at / and /<cfg>/configure, with origin escaped', async () => {
  const seg = encodeConfig({ max: 5 })
  for (const p of ['/', '/configure', `/${seg}/configure`]) {
    const r = await respond('GET', p, undefined, 'https://addon.example.com')
    assert.equal(r.status, 200)
    assert.match(r.text, /addon\.example\.com/)
  }
  assert.match((await respond('GET', `/${seg}/configure`, undefined, 'https://a.b')).text, /value="5"/)
  assert.doesNotMatch((await respond('GET', '/', undefined, 'https://x"><script>')).text, /<script>alert|x"><script>/)
})

test('manifest advertises absolute logo and /logo.png serves a PNG', async () => {
  const m = JSON.parse((await respond('GET', '/manifest.json', undefined, 'https://addon.example.com')).text)
  assert.equal(m.logo, 'https://addon.example.com/logo.png')
  const l = await respond('GET', '/logo.png')
  assert.equal(l.headers['Content-Type'], 'image/png')
  assert.deepEqual([...l.body.subarray(1, 4)], [0x50, 0x4e, 0x47])
  const cfg = JSON.parse((await respond('GET', `/${encodeConfig({ max: 5 })}/manifest.json`, undefined, 'https://a.b')).text)
  assert.equal(cfg.logo, 'https://a.b/logo.png')
})

test('manifest carries the stremio-addons.net verification block', async () => {
  const m = JSON.parse((await respond('GET', '/manifest.json', undefined, 'https://a.b')).text)
  assert.equal(m.stremioAddonsConfig.issuer, 'https://stremio-addons.net')
  assert.ok(m.stremioAddonsConfig.signature.split('.').length === 5)
})
