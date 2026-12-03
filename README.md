# lt-dictionary.github.io

The static website of a Lithuanian dictionary of inflected forms, published at <https://lt-dictionary.github.io/>.

Every page is plain HTML and CSS and works without JavaScript, opened from a server or from disk.

## Data

The website builds from two data repositories:

- [lt-dictionary/lt-dictionary](https://github.com/lt-dictionary/lt-dictionary): one JSON file per entry with its paradigm tables.
- [lt-dictionary/lt-categories](https://github.com/lt-dictionary/lt-categories): categories of words, such as months or colours.

`data.lock.json` names the commit of each data repository that the site is built from. A change of the data changes that file, and the push builds and deploys the site.

## Building

Node.js 24 or later.

```sh
git clone https://github.com/lt-dictionary/lt-dictionary data/lt-dictionary
git clone https://github.com/lt-dictionary/lt-categories data/lt-categories
npm ci
npm run build
```

The site is written to `dist/`. Open `dist/index.html` in a browser. Set `WEBSITE_BASE_URL` to the published address to add canonical links and `sitemap.xml`. `WEBSITE_DICTIONARY` and `WEBSITE_CATEGORIES` point the build at other data folders.

Checks of the built site:

```sh
npm run check:static                   # page weight and script language level
npx playwright install chromium
npm run check:browser                  # accessibility (axe), layout and loading budgets (Lighthouse)
```

## How this repository is made

The files are published from a private repository by a bot. Changes made here directly are overwritten by the next publication.

## Licence

The website code is under the [BSD Zero Clause licence (0BSD)](LICENSE): you may use it for any purpose without keeping a notice or giving credit. The data has its own licence, CC0 1.0, stated in each data repository.
