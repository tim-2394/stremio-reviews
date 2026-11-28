# Stremio Reviews & Comments

A [Stremio](https://www.stremio.com) addon that puts community opinions in the stream list.

- **Movies** — popular reviews from [Letterboxd](https://letterboxd.com)
- **Series & episodes** — top comments from [Trakt](https://trakt.tv) (per episode)

Stremio has no comments feature, so each review is shown as a row in the stream list:
author, rating and likes in the title, review text underneath. Tap a row to open the
review in your browser. Reviews flagged as spoilers are hidden until you open them.

Works alongside other addons (e.g. Stremboxd). Not affiliated with Stremio, Letterboxd or Trakt.

## Install

Host it (see [Deploy](#deploy)), then in Stremio: **Addons → Install from URL** and paste
`https://<your-host>/manifest.json`. Stremio only installs remote addons over **https**.

## Configuration

| Variable | Required | Purpose |
|---|---|---|
| `TRAKT_CLIENT_ID` | for series | Trakt API client id. Without it, series return no rows; movies still work. |
| `PORT` | no | Port for the Node server (default `7100`). |

### Get a Trakt client id (free)

1. Sign in at trakt.tv and open <https://trakt.tv/oauth/applications> → **New Application**.
2. Name: anything. Redirect URI: `urn:ietf:wg:oauth:2.0:oob`. Save.
3. Copy the **Client ID**. The secret isn't needed.

## Run locally

```sh
npm install
TRAKT_CLIENT_ID=your_id npm start   # http://localhost:7100/manifest.json
npm test
```

macOS note: port 7000 is used by AirPlay Receiver, hence the 7100 default.

## Deploy

All targets share one request handler (`handler.js`).

**Vercel** (what the author uses): import the repo, add `TRAKT_CLIENT_ID` under
Environment Variables, deploy. Vercel picks up `server.js` automatically; `vercel.json` pins
the function to `fra1`, change `regions` to be near you. Use the short production domain
(`<project>.vercel.app`), not the per-deployment URL: that one sits behind Vercel
Authentication and Stremio can't reach it.

**Docker**:

```sh
cp .env.example .env      # set TRAKT_CLIENT_ID
docker compose up -d --build
```

Put an https reverse proxy in front of port 7100 (Caddy, Nginx Proxy Manager, Traefik)
or use a Cloudflare Tunnel.

**Cloudflare Workers**: `npx wrangler deploy`, then
`npx wrangler secret put TRAKT_CLIENT_ID`. Workers get a `<name>.<account>.workers.dev` URL.

## How it works

```
Stremio ──/stream/movie/tt0133093.json──▶ handler.js
   movie:  IMDb id ─▶ Letterboxd slug ─▶ film page ─▶ "Popular reviews" ─▶ streams
   series: tt…:S:E ─▶ Trakt search ─▶ /shows/{slug}/seasons/S/episodes/E/comments ─▶ streams
```

- **Slug lookup** races two sources and takes the first that succeeds: Cinemeta title/year
  guessed into a slug and verified against the IMDb link on the Letterboxd page, and a Wikidata
  query (IMDb `P345` → Letterboxd `P6127`). Every upstream call has a timeout.
- **Reviews** come from the popular-reviews block of the film page (~12). Letterboxd has no
  public reviews API, so this is HTML scraping and can break if the markup changes. Its
  Cloudflare protection blocks browser-like User-Agents, so a plain one is sent.
- **Caching**: in-memory per instance (pages 6 h, slugs 30 d) plus `Cache-Control` for CDNs.
  Errors and empty results are cached for 30 s only.
- Failures never break Stremio: any error returns an empty stream list.

## Limitations

- Movies show only ~12 popular Letterboxd reviews; no pagination.
- Rows are not playable; they open a link. Some Stremio clients (e.g. certain TV builds)
  may not open `externalUrl`.
- Scraping depends on third-party markup and bot rules. Be considerate and don't remove the caching.

## License

[MIT](LICENSE)
