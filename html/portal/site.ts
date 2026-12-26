import { FIELD } from '../../shared/controls';
import { type MenuTopic } from '../../shared/menu';
import { absolute, escape, page, SITE_NAME } from './html';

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

/** `notFoundCss` is `css` with addresses from the site's root, since the not-found page holds it inline at any address. */
export type PortalOptions = { css: string; notFoundCss: string; script: string; sessionsScript: string; baseUrl?: string; topics?: MenuTopic[] };

function homePage(baseUrl: string | undefined, topics: MenuTopic[]): string {
	return page({
		path: 'index.html',
		topics,
		title: `Lietuvių kalba – ${SITE_NAME}`,
		description: 'Įrankiai lietuvių kalbai mokytis: žodynas su visomis žodžių formomis ir kirčiavimu, taip pat sakinių pratybos.',
		baseUrl,
		head: '<script type="module" src="search.js"></script>\n<script type="module" src="sessions.js"></script>\n',
		main: `<h1 id="content" tabindex="-1">Lietuvių kalba</h1>
<div id="search" class="search" hidden>
<label for="search-input">Ieškoti žodyne</label>
<input id="search-input" class="${FIELD}" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="search-list" autocomplete="off" autocapitalize="none" spellcheck="false">
<div id="search-list" class="suggestions" role="listbox" aria-label="Pasiūlymai" hidden></div>
<p id="search-status" class="status" role="status" aria-live="polite"></p>
</div>
<section id="sessions" class="sessions" aria-labelledby="sessions-heading" hidden>
<h2 id="sessions-heading">Nebaigtos pratybos</h2>
<ul id="sessions-list"></ul>
</section>
<p class="dictionary"><a href="${DICTIONARY_PATH}">Žodynas</a></p>
<p class="dictionary"><a href="${PRACTICE_PATH}">Pratybos</a></p>
<p class="dictionary"><a href="${DECKS_PATH}">Kaladės</a></p>`
	});
}

/**
 * Sends a former dictionary address to the same path, query and fragment under zodynas/, and the page
 * of the topics, categories/topic.html, published until 2026-12, to their list on the index. Plain ES5:
 * it runs in every browser that runs scripts, and es-check reads only .js files.
 */
export function forwardingScript(root: string): string {
	const folders = FORWARDED_FOLDERS.join('|');
	return `<script>(function(){var r=${JSON.stringify(root)},d=r+${JSON.stringify(DICTIONARY_PATH)},p=location.pathname,t='categories/topic.html';if(p===r+t||p===d+t)location.replace(d+'index.html#topic');else if(p.indexOf(r)===0&&/^(${folders})\\//.test(p.slice(r.length)))location.replace(d+p.slice(r.length)+location.search+location.hash);})();</script>\n`;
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
	const dictionary = baseUrl ? absolute(baseUrl, DICTIONARY_PATH) : root + DICTIONARY_PATH;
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
<p>Šiuo adresu puslapio nėra. Žodyno puslapiai dabar yra adresu ${escape(dictionary)}.</p>
<ul>
<li><a href="${escape(home)}">Pradžia</a></li>
<li><a href="${escape(dictionary)}">Žodynas</a></li>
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
export function planPortal({ css, notFoundCss, script, sessionsScript, baseUrl, topics = [] }: PortalOptions): Map<string, string> {
	const files = new Map<string, string>();
	files.set('index.html', homePage(baseUrl, topics));
	files.set('404.html', notFoundPage(notFoundCss, baseUrl, topics));
	files.set('site.css', css);
	files.set('search.js', script);
	files.set('sessions.js', sessionsScript);
	files.set('.nojekyll', '');
	files.set('robots.txt', robotsTxt(baseUrl));
	if (baseUrl) {
		const pages = [...files.keys()].filter((path) => path.endsWith('.html') && path !== '404.html');
		files.set('sitemap.xml', sitemap(baseUrl, pages));
	}
	return files;
}
