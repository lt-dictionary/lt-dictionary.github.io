import { absolute, escape, page, SITE_NAME } from './html';
import { DECK_LABELS, LABELS } from './labels';
import { LOAD_FAILED_ID, LOADING_BAR_ID, LOADING_SCRIPT, LOADING_STATUS_ID, RETRY_ID } from './loading';
import { indexOf, type Release } from './releases';
import { DECKS_ROUTE, TRAIL_ID } from './routes';
import { buttonClass, CHECK } from '../shared/controls';
import { type MenuTopic } from '../shared/menu';
import { trail } from '../shared/trail';

/** Where the dictionary website and the portal are published, relative to the practice app. */
export const DICTIONARY_PATH = '../zodynas/';
export const PORTAL_PATH = '../';

/** The exercise types the form offers, in the session id's bit order. */
export const FORM_TYPES = ['fill-verb', 'fill-group'] as const;
export const COUNTS = [5, 10, 20];
export const DEFAULT_COUNT = 10;

/** The page's own script, which loads the script of the view the fragment names. */
export const START_SCRIPT = 'start.js';
export const SENTENCES_SCRIPT = 'sentences.js';
export const DECKS_SCRIPT = 'decks.js';
export const MANIFEST = 'app.webmanifest';

export type PracticeOptions = { css: string; startScript: string; script: string; deckScript: string; releases: Release[]; links: Record<string, string>; baseUrl?: string; topics?: MenuTopic[] };

const json = (value: unknown) => `${JSON.stringify(value, null, '\t')}\n`;

/**
 * The one page, holding the markup of both views, each hidden until `start.js` shows it. Without
 * scripts it says that the exercises and the decks need JavaScript, so no control is there that does
 * nothing. The form's verbs are the newest release's.
 */
function indexPage(newest: Release, baseUrl: string | undefined, topics: MenuTopic[]): string {
	const types = FORM_TYPES.map((type) => `<label class="choice"><input class="${CHECK}" type="checkbox" name="tipas" value="${type}" checked> ${escape(LABELS.typeNames[type])}</label>`).join('\n');
	const verbs = newest.verbs.map((verb, position) => `<label class="choice"><input class="${CHECK}" type="checkbox" name="veiksmazodis" value="${position}" checked> <span lang="lt">${escape(verb.baseForm)}</span></label>`).join('\n');
	const counts = COUNTS.map((count) => `<label class="choice"><input class="${CHECK}" type="radio" name="kiekis" value="${count}"${count === DEFAULT_COUNT ? ' checked' : ''}> ${count}</label>`).join('\n');
	return page({
		path: 'index.html',
		title: `${LABELS.title} – lt-dictionary`,
		description: LABELS.description,
		baseUrl,
		topics,
		trail: trail([{ text: LABELS.home, href: PORTAL_PATH }, { text: LABELS.title }], TRAIL_ID),
		head: `<link rel="manifest" href="${MANIFEST}">\n<script type="module" src="${START_SCRIPT}" blocking="render" data-view-sentences="${SENTENCES_SCRIPT}" data-view-decks="${DECKS_SCRIPT}"></script>\n<script>${LOADING_SCRIPT}</script>\n`,
		main: `<h1 id="content" tabindex="-1">${LABELS.title}</h1>
<div id="no-script">
<p>${escape(LABELS.noScript)}</p>
<p>${escape(LABELS.builder)} <a href="${DICTIONARY_PATH}sakiniai/">${escape(LABELS.builderLink)}</a></p>
</div>
<div id="sentences" hidden>
<p>${escape(LABELS.intro)}</p>
<p id="pranesimas" class="message" role="status" aria-live="polite"></p>
<form id="nustatymai" class="settings" data-release="${escape(newest.name)}" hidden novalidate>
<fieldset>
<legend>${escape(LABELS.types)}</legend>
${types}
</fieldset>
<fieldset>
<legend>${escape(LABELS.verbs)}</legend>
${verbs}
</fieldset>
<fieldset>
<legend>${escape(LABELS.count)}</legend>
${counts}
</fieldset>
<p id="nustatymu-klaida" class="error" role="alert"></p>
<button type="submit" class="${buttonClass('filled')}">${escape(LABELS.start)}</button>
</form>
<section id="pratybos" class="session" hidden></section>
<p class="links"><a href="${DECKS_ROUTE}">${escape(DECK_LABELS.title)}</a></p>
</div>
<div id="deck-view" hidden>
<p id="intro">${escape(DECK_LABELS.intro)}</p>
<div id="deck-page"></div>
</div>
<div id="${LOAD_FAILED_ID}" class="load-failed" role="alert">
<p>${escape(LABELS.loadFailed)}</p>
<button type="button" id="${RETRY_ID}" class="${buttonClass('filled')}">${escape(LABELS.retry)}</button>
</div>
<div id="${LOADING_BAR_ID}" class="loading-bar" role="progressbar" aria-label="${escape(LABELS.loading)}"></div>
<p id="${LOADING_STATUS_ID}" class="visually-hidden" role="status"></p>`
	});
}

/** The scope is the whole site, so that links to the dictionary open in the app's window. */
const manifest = () =>
	json({
		id: '/practice/',
		name: SITE_NAME,
		lang: 'lt',
		start_url: `./${DECKS_ROUTE}`,
		scope: PORTAL_PATH,
		display: 'standalone',
		icons: [192, 512].map((size) => ({ src: `${PORTAL_PATH}icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png' }))
	});

function sitemap(baseUrl: string): string {
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${escape(absolute(baseUrl, ''))}</loc></url>\n</urlset>\n`;
}

/** Every file of the practice app, path to content. */
export function planPractice({ css, startScript, script, deckScript, releases, links, baseUrl, topics = [] }: PracticeOptions): Map<string, string> {
	const newest = releases[releases.length - 1];
	const files = new Map<string, string>();
	files.set('index.html', indexPage(newest, baseUrl, topics));
	files.set(MANIFEST, manifest());
	files.set('site.css', css);
	files.set(START_SCRIPT, startScript);
	files.set(SENTENCES_SCRIPT, script);
	files.set(DECKS_SCRIPT, deckScript);
	for (const release of releases) {
		files.set(`data/${release.name}/index.json`, json(indexOf(release)));
		for (const verb of release.verbs) files.set(`data/${release.name}/verb/${verb.slug}.json`, verb.text);
	}
	files.set('data/links.json', json(links));
	if (baseUrl) files.set('sitemap.xml', sitemap(baseUrl));
	return files;
}
