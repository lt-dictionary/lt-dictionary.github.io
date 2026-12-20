import { cpSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';

import { planWholeSite } from '../build';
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
