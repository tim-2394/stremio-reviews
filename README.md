<p align="center">
  <img src="assets/banner.svg" alt="Reviews & Comments for Stremio" width="100%">
</p>

<p align="center">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue">
  <img alt="Node 20.18.1+" src="https://img.shields.io/badge/node-%E2%89%A520.18.1-339933">
  <img alt="Stremio addon" src="https://img.shields.io/badge/Stremio-addon-8b5cf6">
</p>

Stremio has no comments section. This addon adds one.
Open a **movie** and see popular [Letterboxd](https://letterboxd.com) reviews.
Open a **series episode** and see top [Trakt](https://trakt.tv) comments for that exact episode.

<p align="center">
  <img src="assets/screenshot.png" alt="Review rows in Stremio's stream list" width="360">
</p>

Reviews appear as rows in the stream list. Tap a row to read the full review in your browser.
Spoiler-flagged reviews stay hidden until you open them.

## Install

1. Open **<https://stremio-comment-section.vercel.app/configure>**
2. Pick your options (all optional).
3. Click **Install in Stremio**.

No Letterboxd or Stremio login needed. Works alongside your other addons.

## Options

Everything is optional and lives in your install URL. Nothing is stored on the server.

| Option | Default | |
|---|---|---|
| Rows per title | 12 | 1 to 15 |
| Hide spoilers | on | Off shows full spoiler text in the list |
| Your own Trakt client ID | host's | Free at [trakt.tv/oauth/applications](https://trakt.tv/oauth/applications), redirect URI `urn:ietf:wg:oauth:2.0:oob`. An app ID, not a password, but visible in your URL. |

## How it works

```mermaid
flowchart LR
  S[Stremio] -->|IMDb id| A[This addon]
  A -->|movie| L[Letterboxd film page]
  A -->|series episode| T[Trakt comments API]
  L --> R[Review rows]
  T --> R
  R --> S
```

Letterboxd has no public reviews API, so movie reviews are read from the public film page
(about 12 popular reviews). Results are cached. Any failure returns an empty list, so the
addon never blocks Stremio.

## Limitations

- Movies show about 12 popular reviews, no pagination.
- Rows aren't playable. They open a link, which some Stremio clients may not support.
- Scraping depends on Letterboxd's markup and can stop working at any time.

## Development

```sh
npm install
TRAKT_CLIENT_ID=your_id npm start   # http://localhost:7100/manifest.json
npm test
```

Needs Node 20.18.1+. Deployed on Vercel; set `TRAKT_CLIENT_ID` as the default Trakt key.

## Legal and privacy

Not affiliated with Stremio, Letterboxd or Trakt. Letterboxd's terms restrict automated access
and it offers an official API on request. This project reads public film pages for personal,
non-commercial use, caches heavily, and links back to every review. Anyone running a public
instance must comply with both services' terms. Review text belongs to its authors.
The host sees the IMDb ids Stremio requests and stores nothing beyond short-lived memory caches.

## License

[MIT](LICENSE)
