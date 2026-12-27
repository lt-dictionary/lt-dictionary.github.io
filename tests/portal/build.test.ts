import { describe, expect, test } from 'vitest';

import { forwardingScript, planPortal } from '../../html/portal/site';
import { SEARCH_PLACE_SCRIPT } from '../../shared/search-place';
import type { DictionaryIndex } from '../../shared/dictionary-index';

const BASE = 'https://lt-dictionary.github.io/';
const index: DictionaryIndex = {
	letters: [
		{ text: 'C', path: 'zodynas/letters/c.html' },
		{ text: 'Č', path: 'zodynas/letters/č.html' }
	],
	schemes: [{ id: 'topic', name: 'Temos', categories: [{ text: 'Spalvos', path: 'zodynas/categories/topic/colors.html', count: 17 }] }],
	casesPath: 'zodynas/cases.html',
	conjugationPath: 'zodynas/conjugation.html',
	diminutivesPath: 'zodynas/diminutives.html',
	buildersPath: 'zodynas/sakiniai/index.html'
};
const parts = { css: 'body{margin:0}', notFoundCss: 'body{margin:0}', script: 'export{};', sessionsScript: 'listSessions();', index };
const withAddress = planPortal({ ...parts, baseUrl: BASE });
const withoutAddress = planPortal(parts);

describe('portal files', () => {
	test('the root holds the home page, the not-found page, the stylesheet, the scripts, .nojekyll, robots.txt and the sitemap', () => {
		expect([...withAddress.keys()].sort()).toEqual(['.nojekyll', '404.html', 'index.html', 'robots.txt', 'search.js', 'site.css', 'sitemap.xml']);
		expect(withAddress.get('.nojekyll')).toBe('');
	});

	test('the home page is Lithuanian, holds an empty place for the search field, which the script fills, and links nowhere to the former index zodynas/', () => {
		const home = withAddress.get('index.html')!;
		expect(home).toContain('<html lang="lt">');
		expect(home).toMatch(/<h1[^>]*>Lietuvių kalbos žodynas ir pratybos<\/h1>/);
		expect(home).toContain('<title>Lietuvių kalbos žodynas ir pratybos – lt-dictionary</title>');
		expect(home).not.toMatch(/href="zodynas\/(index\.html)?"/);
		expect(home).toContain('<div id="search" class="search"></div>');
		expect(home).toContain('<script type="module" src="search.js"></script>');
		expect(home).toContain(`<link rel="canonical" href="${BASE}">`);
	});

	test('the home page holds the unfinished-session list hidden, after the search field and before the letters, and its script right after it', () => {
		const home = withAddress.get('index.html')!;
		expect(home).toContain('<section id="sessions" class="sessions" aria-labelledby="sessions-heading" hidden>');
		expect(home).toContain('<h2 id="sessions-heading">Nebaigtos pratybos</h2>');
		expect(home).toContain('<ul id="sessions-list"></ul>\n</section>\n<script>listSessions();</script>\n<ul class="letters alphabet"');
		expect(home.indexOf('id="search"')).toBeLessThan(home.indexOf('id="sessions"'));
	});

	test('robots.txt allows every crawler and names the sitemaps of the portal, the dictionary and the practice app', () => {
		expect(withAddress.get('robots.txt')).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${BASE}sitemap.xml\nSitemap: ${BASE}zodynas/sitemap.xml\nSitemap: ${BASE}practice/sitemap.xml\n`);
		expect(withoutAddress.get('robots.txt')).toBe('User-agent: *\nAllow: /\n');
	});

	test('the sitemap lists the home page and neither the not-found page nor a dictionary page', () => {
		const sitemap = withAddress.get('sitemap.xml')!;
		expect([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])).toEqual([BASE]);
		expect(withoutAddress.has('sitemap.xml')).toBe(false);
	});

	test('the not-found page is Lithuanian, links home by an absolute address and not to the former index of the dictionary, and is not indexed', () => {
		const page = withAddress.get('404.html')!;
		expect(page).toContain('<html lang="lt">');
		expect(page).toContain(`<a href="${BASE}">Pradžia</a>`);
		expect(page.slice(page.indexOf('<main>'))).not.toContain('zodynas/');
		expect(page).toContain('<meta name="robots" content="noindex">');
		expect(page).not.toContain('rel="canonical"');
		expect(page).toContain(forwardingScript('/'));
	});
});

test('a closing script tag in the code of the session list does not end its script element', () => {
	const home = planPortal({ ...parts, sessionsScript: "f('</script>');" }).get('index.html')!;
	expect(home).toContain("<script>f('<\\/script>');</script>");
});

describe('the sections of the home page', () => {
	const mainOf = (files: Map<string, string>) => {
		const home = files.get('index.html')!;
		return home.slice(home.indexOf('<main>'));
	};

	test('stand in the order letters, Linksniai, Asmenavimas, Pratybos, Temos, credit of the data', () => {
		const main = mainOf(withAddress);
		const places = ['class="letters alphabet"', '>Linksniai</a>', '>Asmenavimas</a>', '<h2>Pratybos</h2>', '<h2 id="topic">Temos</h2>', '<footer'].map((part) => main.indexOf(part));
		expect(places).not.toContain(-1);
		expect(places).toEqual([...places].sort((a, b) => a - b));
	});

	test('the letters are a list with a name for screen readers, their addresses percent-encoded', () => {
		expect(mainOf(withAddress)).toContain('<ul class="letters alphabet" aria-label="Žodžiai pagal pirmąją raidę"><li><a href="zodynas/letters/c.html">C</a></li><li><a href="zodynas/letters/%C4%8D.html">Č</a></li></ul>');
	});

	test('Pratybos links the sentence exercises, the decks and the sentence builder', () => {
		const links = [...mainOf(withAddress).matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map((m) => `${m[2]}→${m[1]}`);
		expect(links).toEqual(expect.arrayContaining(['Linksniai→zodynas/cases.html', 'Asmenavimas→zodynas/conjugation.html', 'Mažybiniai žodžiai→zodynas/diminutives.html', 'Sakinių pratybos→practice/', 'Kaladės→practice/#/decks', 'Sakinių konstruktorius→zodynas/sakiniai/index.html']));
	});

	test('a topic shows its number of words', () => {
		expect(mainOf(withAddress)).toContain('<a href="zodynas/categories/topic/colors.html">Spalvos</a> <span class="note">17</span>');
	});

	test('a release without a case and a conjugation reference, diminutives, sentence files and topics leaves their links and headings out', () => {
		const main = mainOf(planPortal({ ...parts, index: { letters: index.letters, schemes: [] } }));
		for (const absent of ['Linksniai', 'Asmenavimas', 'Mažybiniai žodžiai', 'Sakinių konstruktorius', 'Temos']) expect(main).not.toContain(absent);
		expect(main).toContain('Kaladės');
	});
});

describe('the script that keeps the search field’s room', () => {
	const run = (modules: boolean) => {
		const names: string[] = [];
		new Function('HTMLScriptElement', 'document', SEARCH_PLACE_SCRIPT)({ prototype: modules ? { noModule: false } : {} }, { documentElement: { setAttribute: (name: string) => names.push(name) } });
		return names;
	};

	test('marks the page only in a browser with module scripts, before the stylesheet', () => {
		expect(run(true)).toEqual(['data-search']);
		expect(run(false)).toEqual([]);
		const home = withAddress.get('index.html')!;
		expect(home.indexOf(SEARCH_PLACE_SCRIPT)).toBeGreaterThan(0);
		expect(home.indexOf(SEARCH_PLACE_SCRIPT)).toBeLessThan(home.indexOf('<link rel="stylesheet"'));
	});
});

describe('forwarding a former dictionary address', () => {
	const forwarded = (pathname: string, search = '', hash = '') => {
		const script = forwardingScript('/').replace(/^<script>|<\/script>\n$/g, '');
		let target: string | undefined;
		new Function('location', script)({ pathname, search, hash, replace: (url: string) => (target = url) });
		return target;
	};

	test('an entry page goes to the same path, query and fragment under zodynas/', () => {
		expect(forwarded('/adjective/aiskus.html', '?x', '#y')).toBe('/zodynas/adjective/aiskus.html?x#y');
	});

	test('every former top-level folder is forwarded', () => {
		for (const folder of ['adjective', 'categories', 'letters', 'noun', 'participle', 'verb']) expect(forwarded(`/${folder}/a.html`)).toBe(`/zodynas/${folder}/a.html`);
	});

	test('the former page of the topics is not sent to their list, which has left the dictionary', () => {
		expect(forwarded('/categories/topic.html')).toBe('/zodynas/categories/topic.html');
		for (const path of ['/zodynas/categories/topic.html', '/zodynas/categories/topic/nera.html', '/zodynas/', '/zodynas/index.html']) expect(forwarded(path), path).toBeUndefined();
	});

	test('another missing address, and a missing page under zodynas/, stay', () => {
		expect(forwarded('/nera.html')).toBeUndefined();
		expect(forwarded('/nouns/a.html')).toBeUndefined();
		expect(forwarded('/zodynas/noun/a.html')).toBeUndefined();
	});
});
