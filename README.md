# lt-dictionary.github.io

The home page of the `lt-dictionary` organization, published at <https://lt-dictionary.github.io/>: tools for learning Lithuanian, starting with a search field that leads into the dictionary at <https://lt-dictionary.github.io/zodynas/>.

The page is plain HTML and CSS and works without JavaScript; with it, a search field suggests dictionary entries as you type. The dictionary itself is a separate site, built from [lt-dictionary/zodynas](https://github.com/lt-dictionary/zodynas): this repository holds no dictionary data. The search field reads the index the dictionary publishes at `zodynas/paieska.json` when it is first focused.

A missing address at the root is answered by `404.html`. An address under one of the dictionary's former folders (`adjective/`, `noun/`, `letters/` and the others), from when the dictionary was published at the root, is sent on to the same path under `zodynas/`.

## Building

Node.js 24 or later.

```sh
npm ci
npm run build
```

The site is written to `dist/`. Set `WEBSITE_BASE_URL` to the published address to add canonical links, absolute links on the not-found page, the sitemaps in `robots.txt` and `sitemap.xml`.

Checks of the built site, run against the sample index `tests/fixtures/paieska.json` instead of the dictionary:

```sh
npm run check:static                   # page weight and script language level
npx playwright install chromium
npm run check:browser                  # accessibility (axe), search, layout and loading budgets (Lighthouse)
```

## How this repository is made

The files are published from a private repository by a bot. Changes made here directly are overwritten by the next publication.

## Licence

The code is under the [BSD Zero Clause licence (0BSD)](LICENSE): you may use it for any purpose without keeping a notice or giving credit.
