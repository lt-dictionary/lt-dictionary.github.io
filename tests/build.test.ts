import { cpSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';

import { planWholeSite } from '../build';
import { assetVersion, resolveReference } from '../shared/versions';
import { cleanUp, realCategories, realDictionary, tempDir } from './dictionary/helpers';

afterAll(cleanUp);

const BASE = 'https://lt-dictionary.github.io/';

/** One practice release made from the real dictionary release, as `make site-build` makes it. */
function releases(): string {
	const dir = tempDir('site-releases-');
	mkdirSync(join(dir, '1'));
	cpSync(join(realDictionary(), 'sentences/verb'), join(dir, '1/verb'), { recursive: true });
	return dir;
}

let planned: { withAddress: Map<string, string>; withoutAddress: Map<string, string> } | undefined;
function sites() {
	if (!planned) {
		const sources = { dictionary: realDictionary(), categories: realCategories(), releases: releases() };
		planned = { withAddress: planWholeSite({ ...sources, baseUrl: BASE }), withoutAddress: planWholeSite(sources) };
	}
	return planned;
}

describe('the whole site', () => {
	test('holds the portal at the root, the dictionary in zodynas/ and the practice app in practice/, with one not-found page', () => {
		const files = sites().withAddress;
		for (const path of ['index.html', '404.html', '.nojekyll', 'robots.txt', 'zodynas/index.html', 'zodynas/noun/gatve.html', 'zodynas/paieska.json', 'practice/index.html']) {
			expect(files.has(path), path).toBe(true);
		}
		expect([...files.keys()].filter((path) => path.endsWith('404.html'))).toEqual(['404.html']);
		expect([...files.keys()].filter((path) => path.endsWith('.nojekyll'))).toEqual(['.nojekyll']);
	});

	test('gives each part its own address under the site address', () => {
		const files = sites().withAddress;
		expect(files.get('zodynas/adjective/aiskus.html')).toContain(`<link rel="canonical" href="${BASE}zodynas/adjective/aiskus.html">`);
		expect(files.get('robots.txt')).toContain(`Sitemap: ${BASE}sitemap.xml\nSitemap: ${BASE}zodynas/sitemap.xml\nSitemap: ${BASE}practice/sitemap.xml\n`);
		const practiceSitemap = files.get('practice/sitemap.xml')!;
		expect([...practiceSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])).toEqual([`${BASE}practice/`]);
	});

	test('writes the cat logo once at the root, as vector paths without an embedded picture', () => {
		const logo = sites().withAddress.get('logo.svg')!;
		expect(logo).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[^"]+">/);
		expect(logo.match(/<path /g)).toHaveLength(4);
		expect(logo).not.toContain('<image');
		expect(logo.length).toBeLessThan(8 * 1024);
		expect([...sites().withAddress.keys()].filter((path) => path.endsWith('logo.svg'))).toEqual(['logo.svg']);
	});

	test('declares no canonical address and writes no sitemap without the site address', () => {
		const files = sites().withoutAddress;
		for (const [path, content] of files) if (path.endsWith('.html')) expect(content, path).not.toContain('rel="canonical"');
		expect([...files.keys()].filter((path) => path.endsWith('sitemap.xml'))).toEqual([]);
	});
});

/** The steps of a page's breadcrumb trail as `text→href`, the current page as its text alone. */
function trailOf(page: string): string[] {
	const nav = /<nav[^>]* aria-label="Naršymo kelias"><ol class="crumbs">(.*?)<\/ol><\/nav>/.exec(page);
	if (!nav) return [];
	return [...nav[1].matchAll(/<li>(?:<a href="([^"]*)">([^<]*)<\/a>|<span aria-current="page">([^<]*)<\/span>)<\/li>/g)].map((m) => (m[3] !== undefined ? m[3] : `${m[2]}→${m[1]}`));
}

describe('the breadcrumb trails', () => {
	test('the dictionary pages run from Pradžia through Žodynas to the page itself', () => {
		const files = sites().withAddress;
		expect(trailOf(files.get('zodynas/index.html')!)).toEqual(['Pradžia→../', 'Žodynas']);
		expect(trailOf(files.get('zodynas/letters/g.html')!)).toEqual(['Pradžia→../../', 'Žodynas→../index.html', 'G']);
		expect(trailOf(files.get('zodynas/noun/gatve.html')!)).toEqual(['Pradžia→../../', 'Žodynas→../index.html', 'G→../letters/g.html', 'gatvė']);
		expect(trailOf(files.get('zodynas/categories/topic/colors.html')!)).toEqual(['Pradžia→../../../', 'Žodynas→../../index.html', 'Temos→../../categories/topic.html', 'Spalvos']);
		expect(trailOf(files.get('zodynas/sakiniai/vaziuoti.html')!)).toEqual(['Pradžia→../../', 'Žodynas→../index.html', 'Sakinių konstruktorius→../sakiniai/index.html', 'važiúoti']);
		expect(trailOf(files.get('zodynas/cases.html')!)).toEqual(['Pradžia→../', 'Žodynas→index.html', 'Linksniai']);
	});

	test('every dictionary page has a trail, and the home and not-found pages none', () => {
		const files = sites().withAddress;
		for (const [path, content] of files) if (path.startsWith('zodynas/') && path.endsWith('.html')) expect(trailOf(content)[0], path).toMatch(/^Pradžia→(\.\.\/)+$/);
		expect(trailOf(files.get('index.html')!)).toEqual([]);
		expect(trailOf(files.get('404.html')!)).toEqual([]);
	});
});

describe('the site menu', () => {
	const hrefsOf = (page: string) => {
		const nav = /<nav class="menu"[^>]*>(.*?)<\/nav>/s.exec(page);
		return nav ? [...nav[1].matchAll(/ (?:href|src)="([^"]*)"/g)].map((m) => m[1]) : [];
	};
	/** The site path a relative link of the page at [from] leads to, with a folder's index for a folder. */
	const resolve = (from: string, href: string) => {
		const url = new URL(href, `https://site.test/${from}`);
		const path = decodeURIComponent(url.pathname.slice(1));
		return path === '' || path.endsWith('/') ? `${path}index.html` : path;
	};

	test('every page has the menu after the skip link, and the scheme script first in its head', () => {
		const files = sites().withAddress;
		for (const [path, content] of files) {
			if (!path.endsWith('.html')) continue;
			expect(content, path).toMatch(/<a class="skip" href="#content">Pereiti prie turinio<\/a>\n<header class="site-header"><nav class="menu" aria-label="Svetainės meniu">/);
			expect(content, path).toMatch(/<meta charset="utf-8">\n<script>try\{/);
		}
	});

	test('from every page but the not-found one, each menu link leads to a file of the site', () => {
		const files = sites().withAddress;
		for (const [path, content] of files) {
			if (!path.endsWith('.html') || path === '404.html') continue;
			for (const href of hrefsOf(content)) expect(files.has(resolve(path, href.split('#')[0])), `${path} → ${href}`).toBe(true);
		}
	});

	test('the not-found page links root-absolute, and its links lead to files of the site', () => {
		const files = sites().withAddress;
		const hrefs = hrefsOf(files.get('404.html')!);
		expect(hrefs.length).toBeGreaterThan(0);
		for (const href of hrefs) {
			expect(href.startsWith('/'), href).toBe(true);
			expect(files.has(resolve('', href.split('#')[0])), href).toBe(true);
		}
	});

	test('the three parts list the same 20 topics, Spalvos among them', () => {
		const files = sites().withAddress;
		const topics = (page: string) => [...page.matchAll(/<a href="[^"]*categories\/topic\/[^"]+">([^<]+)<\/a>/g)].map((m) => m[1]);
		const home = topics(files.get('index.html')!);
		expect(home).toHaveLength(20);
		expect(home).toContain('Spalvos');
		expect(topics(files.get('zodynas/noun/gatve.html')!)).toEqual(home);
		expect(topics(files.get('practice/index.html')!)).toEqual(home);
	});

	test('the menu script is written once at the root', () => {
		expect([...sites().withAddress.keys()].filter((path) => path.endsWith('menu.js'))).toEqual(['menu.js']);
	});
});

describe('the versions of stylesheets and scripts', () => {
	/** The stylesheets and scripts a page references, each as the attribute's value and the site path it names. */
	const assets = (files: Map<string, string>, page: string) =>
		[...files.get(page)!.matchAll(/\s(?:href|src|data-view-[a-z-]+)="([^"?#]+\.(?:css|js))(\?[^"]*)?"/g)].map(([, path, query]) => ({
			value: path + (query ?? ''),
			path: resolveReference(page, path)!,
			query
		}));

	test.each(['zodynas/noun/gatve.html', 'index.html', 'practice/index.html', '404.html'])('every stylesheet and script %s references carries the hash of its file', (page) => {
		const files = sites().withAddress;
		const found = assets(files, page);
		expect(found.length).toBeGreaterThan(0);
		for (const { value, path, query } of found) {
			expect(files.has(path), value).toBe(true);
			expect(query, value).toBe(`?v=${assetVersion(files.get(path)!)}`);
		}
	});

	test('the practice page names its view scripts with their versions', () => {
		const files = sites().withAddress;
		const page = files.get('practice/index.html')!;
		expect(page).toContain(`data-view-sentences="sentences.js?v=${assetVersion(files.get('practice/sentences.js')!)}"`);
		expect(page).toContain(`data-view-decks="decks.js?v=${assetVersion(files.get('practice/decks.js')!)}"`);
	});

	test('two builds from the same sources write the same site', () => {
		const sources = { dictionary: realDictionary(), categories: realCategories(), releases: releases() };
		const again = planWholeSite({ ...sources, baseUrl: BASE });
		const first = sites().withAddress;
		expect([...again.keys()]).toEqual([...first.keys()]);
		for (const [path, content] of first) if (again.get(path) !== content) expect.fail(`${path} differs between two builds`);
	});
});
