import { describe, expect, test } from 'vitest';

import { forwardingScript, planPortal } from '../../html/portal/site';

const BASE = 'https://lt-dictionary.github.io/';
const withAddress = planPortal({ css: 'body{margin:0}', notFoundCss: 'body{margin:0}', script: 'export{};', sessionsScript: 'export{};', baseUrl: BASE });
const withoutAddress = planPortal({ css: 'body{margin:0}', notFoundCss: 'body{margin:0}', script: 'export{};', sessionsScript: 'export{};' });

describe('portal files', () => {
	test('the root holds the home page, the not-found page, the stylesheet, the scripts, .nojekyll, robots.txt and the sitemap', () => {
		expect([...withAddress.keys()].sort()).toEqual(['.nojekyll', '404.html', 'index.html', 'robots.txt', 'search.js', 'sessions.js', 'site.css', 'sitemap.xml']);
		expect(withAddress.get('.nojekyll')).toBe('');
	});

	test('the home page is Lithuanian, links Žodynas to zodynas/, and holds an empty hidden place for the search field, which the script fills', () => {
		const home = withAddress.get('index.html')!;
		expect(home).toContain('<html lang="lt">');
		expect(home).toMatch(/<h1[^>]*>Lietuvių kalbos žodynas ir pratybos<\/h1>/);
		expect(home).toContain('<title>Lietuvių kalbos žodynas ir pratybos – lt-dictionary</title>');
		expect(home).toContain('<a href="zodynas/">Žodynas</a>');
		expect(home).toContain('<a href="practice/">Pratybos</a>');
		expect(home).toContain('<a href="practice/#/decks">Kaladės</a>');
		expect(home).toContain('<div id="search" class="search" hidden></div>');
		expect(home).toContain('<script type="module" src="search.js"></script>');
		expect(home).toContain(`<link rel="canonical" href="${BASE}">`);
	});

	test('the home page holds the unfinished-session list hidden, after the search field and before the links, until its script fills it', () => {
		const home = withAddress.get('index.html')!;
		expect(home).toContain('<section id="sessions" class="sessions" aria-labelledby="sessions-heading" hidden>');
		expect(home).toContain('<h2 id="sessions-heading">Nebaigtos pratybos</h2>');
		expect(home).toContain('<script type="module" src="sessions.js"></script>');
		expect(home.indexOf('id="search"')).toBeLessThan(home.indexOf('id="sessions"'));
		expect(home.indexOf('id="sessions"')).toBeLessThan(home.indexOf('href="zodynas/"'));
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

	test('the not-found page is Lithuanian, links home and to the dictionary by absolute addresses, and is not indexed', () => {
		const page = withAddress.get('404.html')!;
		expect(page).toContain('<html lang="lt">');
		expect(page).toContain(`<a href="${BASE}">Pradžia</a>`);
		expect(page).toContain(`<a href="${BASE}zodynas/">Žodynas</a>`);
		expect(page).toContain('<meta name="robots" content="noindex">');
		expect(page).not.toContain('rel="canonical"');
		expect(page).toContain(forwardingScript('/'));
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

	test('the former page of the topics goes to their list on the index, from both of its addresses', () => {
		for (const path of ['/categories/topic.html', '/zodynas/categories/topic.html']) expect(forwarded(path)).toBe('/zodynas/index.html#topic');
		expect(forwarded('/zodynas/categories/topic/nera.html')).toBeUndefined();
	});

	test('another missing address, and a missing page under zodynas/, stay', () => {
		expect(forwarded('/nera.html')).toBeUndefined();
		expect(forwarded('/nouns/a.html')).toBeUndefined();
		expect(forwarded('/zodynas/noun/a.html')).toBeUndefined();
	});
});
