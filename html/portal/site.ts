import type { DictionaryIndex } from '../../shared/dictionary-index';
import { inlineScript } from '../../shared/inline-script';
import { MENU_LABELS, type MenuTopic } from '../../shared/menu';
import { absolute, escape, href, page, SITE_NAME } from './html';

/** Where the dictionary website is published, relative to the portal. */
export const DICTIONARY_PATH = 'zodynas/';

/** Where the practice app is published, relative to the portal. */
export const PRACTICE_PATH = 'practice/';

/** The practice app's deck list, relative to the portal. */
export const DECKS_PATH = 'practice/#/decks';

/**
 * The top-level folders of the dictionary website from when it was published at the domain root,
 * from 2026-12-04 until its move to zodynas/. A missing address under one of them is forwarded to the same path under zodynas/;
 * a test where both sites are developed checks that a built dictionary website still has each of them.
 * Folders added after the move, such as pronoun/, never had a former address and are not listed.
 */
export const FORWARDED_FOLDERS = ['adjective', 'categories', 'letters', 'noun', 'participle', 'verb'];

/**
 * `notFoundCss` is `css` with addresses from the site's root, since the not-found page holds it inline at
 * any address. `sessionsScript` is a classic script, which the home page runs right after the list it fills:
 * run later, it would add the list above letters already shown and move them.
 */
export type PortalOptions = { css: string; notFoundCss: string; script: string; sessionsScript: string; index: DictionaryIndex; baseUrl?: string; topics?: MenuTopic[] };

/**
 * Keeps the search field's room from the first paint, so that the letters below it do not move when
 * search.js fills it. A classic script in ECMAScript 5; in a browser without module scripts, where
 * search.js does not run, it does nothing and the page has no empty place.
 */
export const SEARCH_PLACE_SCRIPT = `if('noModule'in HTMLScriptElement.prototype)document.documentElement.setAttribute('data-search','')`;

const HOME_HEADING = 'Lietuvių kalbos žodynas ir pratybos';

const item = (path: string, text: string, after = '') => `<li><a href="${escape(path)}">${escape(text)}</a>${after}</li>`;

/** The letters, the case page, the ways to practise and the topics: every way into the site below the search. */
function indexSections({ letters, schemes, casesPath, conjugationPath, buildersPath }: DictionaryIndex): string {
	const practice = [
		item(PRACTICE_PATH, MENU_LABELS.sentences),
		item(DECKS_PATH, MENU_LABELS.decks),
		...(buildersPath ? [item(href(buildersPath), 'Sakinių konstruktorius', ': sudarykite sakinį su veiksmažodžiu ir įrašykite praleistą žodį.')] : [])
	];
	const grammar = [
		...(casesPath ? [`<a href="${escape(href(casesPath))}">${MENU_LABELS.cases}</a>`] : []),
		...(conjugationPath ? [`<a href="${escape(href(conjugationPath))}">${MENU_LABELS.conjugation}</a>`] : [])
	];
	return [
		`<ul class="letters alphabet" aria-label="Žodžiai pagal pirmąją raidę">${letters.map(({ text, path }) => item(href(path), text)).join('')}</ul>`,
		...(grammar.length ? [`<p>${grammar.join(' · ')}</p>`] : []),
		`<h2>${MENU_LABELS.practice}</h2>\n<ul class="link-list">${practice.join('')}</ul>`,
		...schemes.map(
			({ id, name, categories }) =>
				`<h2 id="${escape(id)}">${escape(name)}</h2>\n<ul class="link-list link-columns">${categories.map(({ text, path, count }) => item(href(path), text, ` <span class="note">${count}</span>`)).join('')}</ul>`
		)
	].join('\n');
}

function homePage({ sessionsScript, index, baseUrl, topics = [] }: PortalOptions): string {
	return page({
		path: 'index.html',
		topics,
		title: `${HOME_HEADING} – ${SITE_NAME}`,
		description: 'Įrankiai lietuvių kalbai mokytis: žodynas su visomis žodžių formomis ir kirčiavimu, taip pat sakinių pratybos.',
		baseUrl,
		footer: true,
		earlyScript: SEARCH_PLACE_SCRIPT,
		head: '<script type="module" src="search.js"></script>\n',
		main: `<h1 id="content" tabindex="-1">${HOME_HEADING}</h1>
<div id="search" class="search"></div>
<section id="sessions" class="sessions" aria-labelledby="sessions-heading" hidden>
<h2 id="sessions-heading">Nebaigtos pratybos</h2>
<ul id="sessions-list"></ul>
</section>
<script>${inlineScript(sessionsScript)}</script>
${indexSections(index)}`
	});
}

/**
 * Sends a former dictionary address to the same path, query and fragment under zodynas/. Plain ES5:
 * it runs in every browser that runs scripts, and es-check reads only .js files.
 */
export function forwardingScript(root: string): string {
	const folders = FORWARDED_FOLDERS.join('|');
	return `<script>(function(){var r=${JSON.stringify(root)},p=location.pathname;if(p.indexOf(r)===0&&/^(${folders})\\//.test(p.slice(r.length)))location.replace(r+${JSON.stringify(DICTIONARY_PATH)}+p.slice(r.length)+location.search+location.hash);})();</script>\n`;
}

/** The site's root as an address without the host, for a page served at any depth. */
export const rootPath = (baseUrl?: string) => (baseUrl ? new URL(baseUrl).pathname.replace(/\/?$/, '/') : '/');

/**
 * GitHub Pages serves this file's content at whatever address was missing, at any depth, so
 * relative links on it would resolve against that address: the stylesheet is inline, and the links
 * are absolute when the build knows the site's address.
 */
function notFoundPage(css: string, baseUrl: string | undefined, topics: MenuTopic[]): string {
	const root = rootPath(baseUrl);
	const home = baseUrl ? absolute(baseUrl, '') : root;
	return page({
		path: '404.html',
		title: `Puslapis nerastas – ${SITE_NAME}`,
		description: 'Šiuo adresu puslapio nėra.',
		inlineCss: css,
		noindex: true,
		root,
		topics,
		head: forwardingScript(root),
		main: `<h1 id="content" tabindex="-1">Puslapis nerastas</h1>
<p>Šiuo adresu puslapio nėra.</p>
<ul>
<li><a href="${escape(home)}">Pradžia</a></li>
</ul>`
	});
}

function robotsTxt(baseUrl?: string): string {
	const sitemaps = baseUrl
		? `\nSitemap: ${absolute(baseUrl, 'sitemap.xml')}\nSitemap: ${absolute(baseUrl, `${DICTIONARY_PATH}sitemap.xml`)}\nSitemap: ${absolute(baseUrl, `${PRACTICE_PATH}sitemap.xml`)}\n`
		: '';
	return `User-agent: *\nAllow: /\n${sitemaps}`;
}

function sitemap(baseUrl: string, pages: string[]): string {
	const urls = pages.map((path) => `<url><loc>${escape(absolute(baseUrl, path === 'index.html' ? '' : path))}</loc></url>\n`).join('');
	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}</urlset>\n`;
}

/** Every file of the portal, path to content. */
export function planPortal(options: PortalOptions): Map<string, string> {
	const { css, notFoundCss, script, baseUrl, topics = [] } = options;
	const files = new Map<string, string>();
	files.set('index.html', homePage(options));
	files.set('404.html', notFoundPage(notFoundCss, baseUrl, topics));
	files.set('site.css', css);
	files.set('search.js', script);
	files.set('.nojekyll', '');
	files.set('robots.txt', robotsTxt(baseUrl));
	if (baseUrl) {
		const pages = [...files.keys()].filter((path) => path.endsWith('.html') && path !== '404.html');
		files.set('sitemap.xml', sitemap(baseUrl, pages));
	}
	return files;
}
