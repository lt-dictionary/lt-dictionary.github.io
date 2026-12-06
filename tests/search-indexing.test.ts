import { describe, expect, test } from 'vitest';

import { toEntry } from '../src/release';
import { planSite } from '../src/site';
import { sitemapFiles } from '../src/sitemap';
import { css, realEntries } from './helpers';

const BASE = 'https://example.org/repo/';

let plain: Map<string, string> | undefined;
let addressed: Map<string, string> | undefined;
const withoutAddress = () => (plain ??= planSite(realEntries(), { css }));
const withAddress = () => (addressed ??= planSite(realEntries(), { css, baseUrl: BASE }));

const htmlPages = (files: Map<string, string>) => [...files].filter(([path]) => path.endsWith('.html'));

describe('canonical addresses', () => {
	test('each page declares its own absolute address when the site address is known', () => {
		expect(withAddress().get('adjective/aiskus.html')).toContain(`<link rel="canonical" href="${BASE}adjective/aiskus.html">`);
		expect(withAddress().get('letters/č.html')).toContain(`<link rel="canonical" href="${BASE}letters/%C4%8D.html">`);
	});

	test('no page declares one without the site address', () => {
		for (const [, content] of htmlPages(withoutAddress())) expect(content).not.toContain('rel="canonical"');
	});

	test('the not-found page never declares one, and asks not to be indexed', () => {
		const page = withAddress().get('404.html')!;
		expect(page).not.toContain('rel="canonical"');
		expect(page).toContain('<meta name="robots" content="noindex">');
	});
});

describe('sitemap', () => {
	test('lists every entry, the index and every letter page, and not the not-found page', () => {
		const sitemap = withAddress().get('sitemap.xml')!;
		const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].slice(BASE.length));
		const entries = realEntries().map((entry) => `${entry.key}.html`);
		expect(locs.filter((loc) => !loc.startsWith('letters/') && loc !== 'index.html').sort()).toEqual(entries.sort());
		expect(locs).toContain('index.html');
		expect(locs).toContain('letters/%C5%BE.html');
		expect(locs).not.toContain('404.html');
	});

	test('is not written without the site address', () => {
		expect(withoutAddress().has('sitemap.xml')).toBe(false);
	});

	test('splits into a sitemap index over the per-file limit', () => {
		const paths = Array.from({ length: 50_001 }, (_, i) => `noun/x${i}.html`);
		const files = sitemapFiles(BASE, paths);
		expect([...files.keys()].sort()).toEqual(['sitemap-1.xml', 'sitemap-2.xml', 'sitemap.xml']);
		expect(files.get('sitemap.xml')).toContain('<sitemapindex');
		expect(files.get('sitemap.xml')).toContain(`<loc>${BASE}sitemap-2.xml</loc>`);
		expect(files.get('sitemap-2.xml')!.match(/<url>/g)).toHaveLength(1);
	});
});

describe('robots file', () => {
	test('allows all crawlers and names the sitemap when the address is known', () => {
		expect(withAddress().get('robots.txt')).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${BASE}sitemap.xml\n`);
	});

	test('names no sitemap without the address', () => {
		expect(withoutAddress().get('robots.txt')).toBe('User-agent: *\nAllow: /\n');
	});
});

describe('titles and descriptions', () => {
	const titleOf = (content: string) => content.match(/<title>([^<]*)<\/title>/)![1];
	const descriptionOf = (content: string) => content.match(/<meta name="description" content="([^"]*)">/)![1];

	test('no two pages share a title', () => {
		const titles = htmlPages(withoutAddress()).map(([, content]) => titleOf(content));
		expect(new Set(titles).size).toBe(titles.length);
	});

	test('aiškùs has its plain base form and part of speech in the title, and its plain and stressed base forms in the description', () => {
		const page = withoutAddress().get('adjective/aiskus.html')!;
		expect(titleOf(page)).toBe('aiškus (būdvardis) – lietuvių kalbos žodynas');
		expect(descriptionOf(page)).toBe('aiškus (aiškùs), lietuvių kalbos būdvardis. anglų: clear, bright, understandable. rusų: ясный, понятный, отчётливый');
	});

	test('two nouns rãstas and rastas, the same without stress marks, name their stressed base forms in their titles', () => {
		const noun = (key: string, baseForm: string) =>
			toEntry({ key, id: key, pos: 'noun', baseForm, plain: 'rastas', stressedForms: [baseForm], plainForms: ['rastas'], facts: [], tables: [], plainTables: [], participles: [], idioms: [], categories: [] });
		const pages = planSite([noun('noun/rastas', 'rãstas'), noun('noun/rastas-2', 'rastas')], { css });
		expect(titleOf(pages.get('noun/rastas.html')!)).toBe('rastas (rãstas, daiktavardis) – lietuvių kalbos žodynas');
		expect(titleOf(pages.get('noun/rastas-2.html')!)).toBe('rastas (rastas, daiktavardis) – lietuvių kalbos žodynas');
	});

	test('the letter page for š has a Lithuanian title that names Š', () => {
		expect(titleOf(withoutAddress().get('letters/š.html')!)).toBe('Žodžiai, prasidedantys raide Š – Lietuvių kalbos žodynas');
	});

	test('the index description gives the word count without a plural ending', () => {
		expect(descriptionOf(withoutAddress().get('index.html')!)).toMatch(/^Lietuvių kalbos žodynas su linksniavimo ir asmenavimo lentelėmis\. Žodžių: \d+\.$/);
	});

	test('every entry description is at most 160 characters', () => {
		for (const entry of realEntries()) {
			const description = descriptionOf(withoutAddress().get(`${entry.key}.html`)!)
				.replace(/&#39;/g, "'")
				.replace(/&quot;/g, '"')
				.replace(/&amp;/g, '&')
				.replace(/&lt;/g, '<')
				.replace(/&gt;/g, '>');
			expect([...description].length, entry.key).toBeLessThanOrEqual(160);
		}
	});
});

describe('crawling by links', () => {
	test('following links from the index reaches every entry page', () => {
		const files = withoutAddress();
		const seen = new Set<string>();
		const queue = ['index.html'];
		while (queue.length) {
			const path = queue.shift()!;
			if (seen.has(path) || !files.has(path)) continue;
			seen.add(path);
			const folder = path.split('/').slice(0, -1);
			for (const [, target] of files.get(path)!.matchAll(/<a href="([^"#:]+\.html)"/g)) {
				const parts = [...folder];
				for (const segment of decodeURIComponent(target).split('/')) {
					if (segment === '..') parts.pop();
					else parts.push(segment);
				}
				queue.push(parts.join('/'));
			}
		}
		for (const entry of realEntries()) expect(seen.has(`${entry.key}.html`), entry.key).toBe(true);
	});
});
