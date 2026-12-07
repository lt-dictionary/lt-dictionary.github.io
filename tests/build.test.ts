import { describe, expect, test } from 'vitest';

import { forwardingScript, planPortal } from '../src/site';

const BASE = 'https://lt-dictionary.github.io/';
const withAddress = planPortal({ css: 'body{margin:0}', script: 'export{};', baseUrl: BASE });
const withoutAddress = planPortal({ css: 'body{margin:0}', script: 'export{};' });

describe('portal files', () => {
	test('the root holds the home page, the not-found page, the stylesheet, the script, .nojekyll, robots.txt and the sitemap', () => {
		expect([...withAddress.keys()].sort()).toEqual(['.nojekyll', '404.html', 'index.html', 'robots.txt', 'search.js', 'site.css', 'sitemap.xml']);
		expect(withAddress.get('.nojekyll')).toBe('');
	});

	test('the home page is Lithuanian, links Žodynas to zodynas/, and holds the search field hidden until the script shows it', () => {
		const home = withAddress.get('index.html')!;
		expect(home).toContain('<html lang="lt">');
		expect(home).toMatch(/<h1[^>]*>Lietuvių kalba<\/h1>/);
		expect(home).toContain('<a href="zodynas/">Žodynas</a>');
		expect(home).toContain('<a href="practice/">Pratybos</a>');
		expect(home).toContain('<div id="search" class="search" hidden>');
		expect(home).toContain('<script type="module" src="search.js"></script>');
		expect(home).toContain(`<link rel="canonical" href="${BASE}">`);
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

	test('another missing address, and a missing page under zodynas/, stay', () => {
		expect(forwarded('/nera.html')).toBeUndefined();
		expect(forwarded('/nouns/a.html')).toBeUndefined();
		expect(forwarded('/zodynas/noun/a.html')).toBeUndefined();
	});
});
