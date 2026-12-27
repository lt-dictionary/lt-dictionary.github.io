import { cpSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';

import { planWholeSite } from '../build';
import { ICON_PATHS, iconLinks } from '../shared/favicon';
import { buildFonts } from '../shared/font-files';
import { assetVersion, resolveReference } from '../shared/versions';
import { published } from '../html/dictionary/categories';
import { cleanUp, realCategories, realClassification, realDictionary, realEntries, tempDir } from './dictionary/helpers';

afterAll(cleanUp);

const fonts = await buildFonts();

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
		const sources = { dictionary: realDictionary(), categories: realCategories(), releases: releases(), fonts };
		// Every file but the icons is text, and the tests of the icons read them as bytes.
		planned = { withAddress: planWholeSite({ ...sources, baseUrl: BASE }) as Map<string, string>, withoutAddress: planWholeSite(sources) as Map<string, string> };
	}
	return planned;
}

describe('the whole site', () => {
	test('holds the portal at the root, the dictionary in zodynas/ and the practice app in practice/, with one not-found page', () => {
		const files = sites().withAddress;
		for (const path of ['index.html', '404.html', '.nojekyll', 'robots.txt', 'zodynas/noun/gatve.html', 'zodynas/paieska.json', 'practice/index.html']) {
			expect(files.has(path), path).toBe(true);
		}
		expect(files.has('zodynas/index.html')).toBe(false);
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

	test('holds the three icons at the root, byte for byte as they are kept', () => {
		const files = sites().withAddress as Map<string, unknown>;
		for (const path of ICON_PATHS) expect(readFileSync(join(import.meta.dirname, '../shared/favicon', path)).equals(files.get(path) as Buffer), path).toBe(true);
	});

	test.each([
		['index.html', ''],
		['zodynas/noun/gatve.html', '../../'],
		['practice/index.html', '../'],
		['404.html', '/']
	])('%s names the icons by a path that leads to the root', (path, root) => {
		const page = sites().withAddress.get(path)!;
		expect(page).toContain(iconLinks(root));
		const named = [...page.matchAll(/<link rel="(?:icon|apple-touch-icon)" href="([^"]+)"/g)].map((m) => resolveReference(path, m[1]));
		expect(named).toEqual(['favicon.ico', 'icon.svg', 'apple-touch-icon.png']);
	});

	test.each([
		['site.css', '', 'index.html'],
		['zodynas/site.css', '../', 'zodynas/noun/gatve.html'],
		['practice/site.css', '../', 'practice/index.html'],
		['404.html', '/', '404.html']
	])('%s and the page that uses it name the same address of the font', (holder, root, path) => {
		const files = sites().withAddress;
		for (const weight of [400, 700]) {
			const file = `fonts/noto-sans-latin-${weight}.woff2`;
			const named = `${file}?v=${assetVersion(fonts.get(file)!)}`;
			expect(files.has(file)).toBe(true);
			expect(files.get(holder)).toMatch(new RegExp(`url\\("?${(root + named).replace(/[.?]/g, '\\$&')}"?\\)`));
			const preload = [...files.get(path)!.matchAll(/<link rel="preload" href="([^"]+)"/g)].map((m) => m[1]);
			expect(preload.some((href) => resolveReference(path, href.split('?')[0]) === file && href.endsWith(named))).toBe(true);
		}
	});

	test('names the font by the folder of the site where it is not at the root of its host', () => {
		const files = planWholeSite({ dictionary: realDictionary(), categories: realCategories(), releases: releases(), fonts, baseUrl: 'https://example.org/lt/' }) as Map<string, string>;
		expect(files.get('404.html')).toMatch(/url\("?\/lt\/fonts\/noto-sans-latin-400\.woff2/);
		expect(files.get('404.html')).toContain('<link rel="preload" href="/lt/fonts/noto-sans-latin-400.woff2');
	});

	test('carries the notice of the font', () => {
		expect(sites().withAddress.get('licenses.txt')).toContain('SIL OPEN FONT LICENSE Version 1.1');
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
	return [...nav[1].matchAll(/<li>(?:<a href="([^"]*)">(?:<svg.*?<\/svg>)?([^<]*)<\/a>|<span aria-current="page">([^<]*)<\/span>)<\/li>/g)].map((m) => (m[3] !== undefined ? m[3] : `${m[2]}→${m[1]}`));
}

describe('the breadcrumb trails', () => {
	test('the dictionary pages run from Pradžia to the page itself', () => {
		const files = sites().withAddress;
		expect(trailOf(files.get('zodynas/letters/g.html')!)).toEqual(['Pradžia→../../', 'G']);
		expect(trailOf(files.get('zodynas/noun/gatve.html')!)).toEqual(['Pradžia→../../', 'G→../letters/g.html', 'gatvė']);
		expect(trailOf(files.get('zodynas/categories/topic/colors.html')!)).toEqual(['Pradžia→../../../', 'Temos→../../../#topic', 'Spalvos']);
		expect(trailOf(files.get('zodynas/sakiniai/vaziuoti.html')!)).toEqual(['Pradžia→../../', 'Sakinių konstruktorius→../sakiniai/index.html', 'važiúoti']);
		expect(trailOf(files.get('zodynas/cases.html')!)).toEqual(['Pradžia→../', 'Linksniai']);
		expect(trailOf(files.get('zodynas/conjugation.html')!)).toEqual(['Pradžia→../', 'Asmenavimas']);
		expect(trailOf(files.get('zodynas/diminutives.html')!)).toEqual(['Pradžia→../', 'Mažybiniai žodžiai']);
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
		const topics = (page: string) => [.../<nav class="menu".*?<\/nav>/s.exec(page)![0].matchAll(/<a href="[^"]*categories\/topic\/[^"]+">([^<]+)<\/a>/g)].map((m) => m[1]);
		const home = topics(files.get('index.html')!);
		expect(home).toHaveLength(20);
		expect(home).toContain('Spalvos');
		expect(topics(files.get('zodynas/noun/gatve.html')!)).toEqual(home);
		expect(topics(files.get('practice/index.html')!)).toEqual(home);
	});

	test('only the not-found page carries noindex, by which the visit count knows it', () => {
		const pages = [...sites().withAddress].filter(([path, content]) => path.endsWith('.html') && content.includes('<meta name="robots" content="noindex">'));
		expect(pages.map(([path]) => path)).toEqual(['404.html']);
	});

	test('the menu script is written once at the root', () => {
		expect([...sites().withAddress.keys()].filter((path) => path.endsWith('menu.js'))).toEqual(['menu.js']);
	});
});

describe('crawling by links', () => {
	test('following links from the home page reaches every entry page and every published category page', () => {
		const files = sites().withAddress;
		const seen = new Set<string>();
		const queue = ['index.html'];
		while (queue.length) {
			const path = queue.pop()!;
			if (seen.has(path) || !files.has(path)) continue;
			seen.add(path);
			for (const [, target] of files.get(path)!.matchAll(/<a href="([^"#:]+\.html)"/g)) queue.push(decodeURIComponent(new URL(target, `https://site.test/${path}`).pathname.slice(1)));
		}
		for (const entry of realEntries()) expect(seen.has(`zodynas/${entry.key}.html`), entry.key).toBe(true);
		for (const category of published(realClassification()).categories) expect(seen.has(`zodynas/categories/${category.scheme}/${category.id}.html`), category.id).toBe(true);
	});
});

describe('the parts of Bootstrap in the stylesheets', () => {
	const css = (path: string) => sites().withAddress.get(path)!;

	test('the stylesheet of every part of the site holds its buttons and fields', () => {
		for (const path of ['site.css', 'zodynas/site.css', 'practice/site.css']) for (const rule of ['.btn{', '.form-control{', '.form-select{', '.form-check-input{']) expect(css(path), `${path} ${rule}`).toContain(rule);
	});

	test('no stylesheet holds a colour of Bootstrap or a function the target browsers lack', () => {
		for (const path of ['site.css', 'zodynas/site.css', 'practice/site.css']) {
			expect(css(path), path).not.toContain('#0d6efd');
			expect(css(path), path).not.toMatch(/light-dark\(|color-mix\(|oklch\(|@layer/);
		}
	});
});

describe('the notices of third-party code', () => {
	test.each([
		['practice/decks.js', /^\/\*! preact 10\.\d+\.\d+ \(MIT\), see \/licenses\.txt \*\/\n/],
		['site.css', /^\/\*! bootstrap 5\.3\.\d+ \(MIT\), see \/licenses\.txt \*\/\n/],
		['zodynas/site.css', /^\/\*! bootstrap /],
		['practice/site.css', /^\/\*! bootstrap /],
		['404.html', /<style>\/\*! bootstrap 5\.3\.\d+ \(MIT\), see \/licenses\.txt \*\//]
	])('%s names the packages it holds', (path, expected) => {
		expect(sites().withAddress.get(path)).toMatch(expected);
	});

	test('scripts of the project alone carry no notice', () => {
		for (const path of ['menu.js', 'search.js', 'zodynas/decks.js', 'practice/sentences.js']) expect(sites().withAddress.get(path), path).not.toContain('licenses.txt');
	});

	test('licenses.txt holds the licence of each package once', () => {
		const text = sites().withAddress.get('licenses.txt')!;
		expect(text.match(/^bootstrap 5\.3\.\d+ \(MIT\)$/gm)).toHaveLength(1);
		expect(text.match(/^preact 10\.\d+\.\d+ \(MIT\)$/gm)).toHaveLength(1);
		expect(text).toContain('The Bootstrap Authors');
		expect(text).toContain('Jason Miller');
		expect(text.match(/^\S+ \d+\.\d+\.\d+ \(.+\)$/gm)).toEqual([expect.stringContaining('@expo-google-fonts/noto-sans'), expect.stringContaining('bootstrap'), expect.stringContaining('preact')]);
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
		const sources = { dictionary: realDictionary(), categories: realCategories(), releases: releases(), fonts };
		const again = planWholeSite({ ...sources, baseUrl: BASE });
		const first = sites().withAddress;
		expect([...again.keys()]).toEqual([...first.keys()]);
		for (const [path, content] of first) if (!Buffer.from(again.get(path)!).equals(Buffer.from(content))) expect.fail(`${path} differs between two builds`);
	});
});
