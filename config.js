// Per-user config travels in the URL path: /<base64url(JSON)>/manifest.json
// Nothing secret lives in it: a Trakt client id is an app identifier, not a login.
export const DEFAULTS = { max: 12, spoilers: 'hide' }
const RESERVED = new Set(['stream', 'configure', 'manifest.json'])

export function encodeConfig(cfg) {
  return Buffer.from(JSON.stringify(cfg)).toString('base64url')
}

export function normalizeConfig(raw = {}) {
  const max = Number.isInteger(raw.max) ? Math.min(15, Math.max(1, raw.max)) : DEFAULTS.max
  const spoilers = raw.spoilers === 'show' ? 'show' : 'hide'
  const trakt = typeof raw.trakt === 'string' && /^[A-Za-z0-9_-]{16,128}$/.test(raw.trakt) ? raw.trakt : undefined
  return { max, spoilers, trakt }
}

// "/<cfg>/stream/..." -> { config, rest: "/stream/..." }; unknown/garbled config falls back to defaults
export function parseRoute(path) {
  const m = path.match(/^\/([A-Za-z0-9_-]{8,})(\/.*)$/)
  if (!m || RESERVED.has(m[1])) return { config: normalizeConfig(), rest: path }
  let raw
  try { raw = JSON.parse(Buffer.from(m[1], 'base64url').toString()) } catch { raw = {} }
  return { config: normalizeConfig(raw), rest: m[2] }
}
