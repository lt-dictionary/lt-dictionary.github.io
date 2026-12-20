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
