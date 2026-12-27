# lt-dictionary.github.io

The public site of the `lt-dictionary` organization, published at <https://lt-dictionary.github.io/>: tools for learning Lithuanian. One build writes the whole site:

- the home page at the root, with a search field that leads into the dictionary, the list of unfinished deck sessions, the letters of the dictionary, the ways to practise and the topics;
- the dictionary of inflected forms under `zodynas/`, one page per entry, plus letter pages, categories, the case reference and the sentence builder; the folder has no index page of its own, the home page lists its letters and topics;
- the practice app at `practice/`: sentence exercises and decks of word forms, where a form is typed or chosen from options.

The home page and every dictionary page are plain HTML and CSS and work without JavaScript; scripts only add to them (search suggestions, the deck controls of an entry page, the sentence builder's controls). The practice app is rendered by its scripts in the browser.

A missing address anywhere on the site is answered by the root `404.html`. An address under one of the dictionary's former folders (`adjective/`, `noun/`, `letters/` and the others), from when the dictionary was published at the root, is sent on to the same path under `zodynas/`.

## Source

- `html/`: the pages the build writes as finished HTML and the scripts they load. `html/portal/` writes the home and not-found pages; `html/dictionary/` writes everything under `zodynas/`.
- `app/`: the practice app. `practice/index.html` is one page whose fragment chooses the view: `practice/` the sentence form, `practice/#/sentences/<session id>` a session, `practice/#/decks` the deck list, `practice/#/decks/<deck id>` a deck.
- `shared/`: code both use.
- `styles/`, `checks/`, `tests/`: the stylesheets, the checks of the built site and the unit tests.

`html/` and `app/` do not import each other.

## Font

The site shows its text in Noto Sans, which gives a letter the same width with a stress mark as without. The build cuts the font files from the npm package `@expo-google-fonts/noto-sans`; this repository holds no copy of the font. Its licence, the SIL Open Font License 1.1, is in the built site's `licenses.txt`.

## Sentence builder

For each verb whose release entry has a frame, `zodynas/sakiniai/<slug>.html` composes sentences with that verb, and `zodynas/sakiniai/index.html` lists these pages. Without JavaScript a builder page lists five example sentences composed when the site is built. With JavaScript it shows controls for the subject, the tense, the time word and each word the verb takes, a button for another random sentence, and two exercises made from the sentence: fill in the verb, or fill in a noun group.

The sentences are composed by the sentence engine that the dictionary release carries in `data/lt-dictionary/sentence/`, from the files `data/lt-dictionary/sentences/verb/<slug>.json`. The build bundles that engine into the pages and the practice app; this repository holds no copy of it.

## Practice sessions

A reader picks exercise types (fill in the verb, fill in a noun group), verbs and a number of exercises, and gets a session at `practice/#/sentences/<session id>`, such as `practice/#/sentences/v1.1.3-7-10.xhul4y`. The id names the data release, the settings and a seed, so the same link gives the same exercises in every browser, also after later releases. Progress and decks are kept in the browser's local storage and are never sent anywhere.

## Visit count

Each page of <https://lt-dictionary.github.io/> sends one request to [GoatCounter](https://www.goatcounter.com/help/privacy) when it is opened, with the path of the page and, for a reader who came from another site, that site's address. It sends no deck, no session and no typed text, and sets no cookie. The not-found page sends nothing.

A copy of the site at any other address sends nothing. To count its visits, set `COUNTED_HOST` and `COUNTER` in `shared/visit-count.ts` to its host and to a GoatCounter account of your own.

## Data

The site builds from two data repositories:

- [lt-dictionary/lt-dictionary](https://github.com/lt-dictionary/lt-dictionary): one JSON file per entry with its paradigm tables, the sentence files of verbs with a frame, and the sentence engine.
- [lt-dictionary/lt-categories](https://github.com/lt-dictionary/lt-categories): categories of words, such as months or colours.

`data.lock.json` names the commit of each data repository that the dictionary pages are built from. A change of the data changes that file, and the push builds and deploys the site.

`releases.json` lists every data release the practice app serves, in order: its name, the commit of `lt-dictionary/lt-dictionary` it comes from, and the git tree ids of that commit's `sentences/` and `sentence/`. The publication appends a release when either tree changes, and never changes or removes one. Each release is published unchanged under `practice/data/<name>/`, so a session link keeps the exercises its author saw. A commit `releases.json` names must stay in the history of `lt-dictionary/lt-dictionary`: if it were removed, the build would fail and name that release.

## Building

Node.js 24 or later, and git.

```sh
git clone https://github.com/lt-dictionary/lt-dictionary data/lt-dictionary
git -C data/lt-dictionary checkout "$(jq -r '."lt-dictionary".commit' data.lock.json)"
git clone https://github.com/lt-dictionary/lt-categories data/lt-categories
git -C data/lt-categories checkout "$(jq -r '."lt-categories".commit' data.lock.json)"
npm ci
npm run releases                       # .tmp/releases/<name>/verb/<slug>.json from the history
npm run build                          # dist/
```

Serve `dist/` with any static file server. Set `SITE_BASE_URL` to the published address to add canonical links, the sitemaps and their entries in `robots.txt`. `SITE_DICTIONARY`, `SITE_CATEGORIES` and `SITE_RELEASES` point the build at other data folders.

Checks of the built site:

```sh
npm run kit                            # .tmp/kit/index.html: every control in its states, both colour schemes
npm run check:static                   # page weight and script language level, inline scripts included
npx playwright install chromium firefox webkit
npm run check:browser                  # pages, search, sessions, decks, accessibility (axe), loading budgets (Lighthouse)
```

## How this repository is made

The files are published from a private repository by a bot. Changes made here directly are overwritten by the next publication, except `releases.json`, which the publication extends.

## Licence

The code is under the [MIT licence](LICENSE): you may use it for any purpose, and a copy keeps the copyright line and the text of the licence. The data is under the same licence, stated in each data repository.

The built site also holds third-party code, under the MIT licence too: parts of [Bootstrap](https://getbootstrap.com/) in the stylesheets and [Preact](https://preactjs.com/) in the scripts of the practice app. Each such file names them in its first line, and `licenses.txt` at the root of the site holds their licences. This repository holds no copy of them; `npm ci` installs them.
