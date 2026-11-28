# Stremio Reviews & Comments

A [Stremio](https://www.stremio.com) addon that puts community opinions in the stream list.

- **Movies** — popular reviews from [Letterboxd](https://letterboxd.com)
- **Series & episodes** — top comments from [Trakt](https://trakt.tv) (per episode)

Stremio has no comments feature, so each review is shown as a row in the stream list:
author, rating and likes in the title, review text underneath. Tap a row to open the
review in your browser. Reviews flagged as spoilers are hidden until you open them.

Works alongside other addons (e.g. Stremboxd). Not affiliated with Stremio, Letterboxd or Trakt.

Running a public instance: set `TRAKT_CLIENT_ID` once on the host; users can optionally bring their own.

## Install

Open `https://<host>/configure` (or just the host's root URL). Set the options you want, then
**Install in Stremio**. Or paste `https://<host>/manifest.json` into **Addons → Install from URL**.
Stremio only installs remote addons over **https**. After installing, Stremio's **Configure** button
on the addon reopens the page with your settings.

You don't need a Letterboxd or Stremio login. The addon reads public pages only.

### Per-user options

Options are encoded into your install URL: `https://<host>/<base64url JSON>/manifest.json`.
Nothing is stored server-side.

| Option | Default | Meaning |
|---|---|---|
| Trakt client ID | host's | Use your own Trakt quota instead of the host's. It's an app ID, not a password, but it's visible in your URL. |
| Rows per title | 12 | 1 to 15 |
| Hide spoiler-flagged reviews | on | Off shows full spoiler text in the list |

## Configuration

| Variable | Required | Purpose |
|---|---|---|
| `TRAKT_CLIENT_ID` | for series | The host's default Trakt client id, used when a user doesn't set their own. Without it (and without a user key) series return no rows; movies still work. |
| `PORT` | no | Port for `npm start` (default `7100`). |

### Get a Trakt client id (free)

1. Sign in at trakt.tv and open <https://trakt.tv/oauth/applications> → **New Application**.
2. Name: anything. Redirect URI: `urn:ietf:wg:oauth:2.0:oob`. Save.
3. Copy the **Client ID**. The secret isn't needed.

## Run locally

Node 20.18.1 or newer.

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

**Cloudflare Workers**: `npx wrangler deploy`, then
`npx wrangler secret put TRAKT_CLIENT_ID`. Workers get a `<name>.<account>.workers.dev` URL.

## How it works

```
Stremio ──/stream/movie/tt0133093.json──▶ handler.js
   movie:  IMDb id ─▶ Letterboxd slug ─▶ film page ─▶ "Popular reviews" ─▶ streams
   series: tt…:S:E ─▶ Trakt search ─▶ /shows/{slug}/seasons/S/episodes/E/comments/likes ─▶ top 15 ─▶ streams
```

- **Slug lookup** races two sources and takes the first that succeeds: Cinemeta title/year
  guessed into a slug and verified against the IMDb link on the Letterboxd page, and a Wikidata
  query (IMDb `P345` → Letterboxd `P6127`). Every upstream call has a timeout.
- **Reviews** come from the popular-reviews block of the film page (~12). Letterboxd has no
  public reviews API, so this is HTML scraping and can break if the markup changes.
  Requests identify themselves with a descriptive User-Agent.
- **Caching**: bounded in-memory caches per instance (pages 6 h, slugs 30 d, Trakt 1 h) plus
  `Cache-Control` for CDNs (6 h for results). Failed lookups aren't cached; empty or error
  responses are CDN-cached for 30 s.
- Failures never break Stremio: any error returns an empty stream list.

## Limitations

- Movies show only ~12 popular Letterboxd reviews; no pagination.
- Rows are not playable; they open a link. Some Stremio clients (e.g. certain TV builds)
  may not open `externalUrl`.
- Scraping depends on third-party markup and bot rules, and can stop working at any time.
- Trakt's API is rate limited; the caching keeps usage low.

## Legal & privacy

- Letterboxd's terms of use restrict automated access to the site, and it offers an official
  API on request. This project scrapes public film pages for **personal, non-commercial use**,
  keeps request volume low through caching, and links back to every review. If you run a public
  instance, you are responsible for complying with Letterboxd's and Trakt's terms.
- Review and comment text belongs to its authors.
- Whoever hosts the addon sees the IMDb ids that Stremio requests (what you open). Nothing is
  stored beyond short-lived in-memory caches.

## License

[MIT](LICENSE)
