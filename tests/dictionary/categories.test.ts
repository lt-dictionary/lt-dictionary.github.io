import { afterAll, beforeAll, describe, expect, test } from 'vitest';

import { type Classification, published } from '../../html/dictionary/categories';
import type { Entry } from '../../html/dictionary/data';
import { readClassification } from '../../html/dictionary/release';
import { planSite } from '../../html/dictionary/site';
import { cleanUp, css, readFixture, realCategories, realClassification, realEntries } from './helpers';

let all: Classification;
let entries: Entry[];
let files: Map<string, string>;
/** Built from the real releases without the entries of the 40 countries and of katinas. */
let partial: { all: Classification; entries: Entry[]; files: Map<string, string> };

beforeAll(() => {
	entries = realEntries();
	all = realClassification();
	files = planSite(entries, { css, classification: all });

	const countries = new Set(all.categories.find((c) => c.id === 'countries')!.members.map((m) => m.entryKey!));
	const partialEntries = entries.filter((entry) => !countries.has(entry.key) && entry.key !== 'noun/katinas');
	const partialAll = readClassification(realCategories(), partialEntries);
	partial = { all: partialAll, entries: partialEntries, files: planSite(partialEntries, { css, classification: partialAll }) };
});
afterAll(cleanUp);

describe('reading categories', () => {
	test('reads schemes and categories in scheme and position order with Lithuanian names', () => {
		expect(all.schemes).toContainEqual({ id: 'topic', name: 'Temos' });
		const ids = all.categories.map((c) => c.id);
		expect(ids.indexOf('colors')).toBeLessThan(ids.indexOf('months'));
		expect(all.categories.find((c) => c.id === 'colors')?.name).toBe('Spalvos');
	});

	test('keeps members in category order, with the entry key the entries give, and none for a member without an entry', () => {
		const months = all.categories.find((c) => c.id === 'months')!;
		expect(months.members[0]).toEqual({ text: 'sáusis', pos: 'noun', entryKey: 'noun/sausis' });
		const pets = all.categories.find((c) => c.id === 'pets')!;
		expect(pets.members.find((m) => m.text === 'šuo')?.entryKey).toBeNull();
		expect(pets.members.find((m) => m.text === 'katė')?.entryKey).toBe('noun/kate');
	});

	test('only the schemes of the categories release are read: internal schemes are not in it', () => {
		expect(all.schemes.map((s) => s.id)).toEqual(['topic']);
		expect(all.categories.every((c) => c.scheme === 'topic')).toBe(true);
	});
});

describe('published categories', () => {
	test('colors is published with its 17 linked members in order', () => {
		const colors = published(all).categories.find((c) => c.id === 'colors')!;
		expect(colors.members).toHaveLength(17);
		expect(colors.members.every((m) => m.entryKey !== null)).toBe(true);
		expect(colors.members[0].text).toBe('juodas');
	});

	test('countries, with no entries, is not published', () => {
		expect(published(partial.all).categories.some((c) => c.id === 'countries')).toBe(false);
	});

	test('every topic category is published except day-adverbs and frequency-adverbs, whose members are all adverbs', () => {
		const ids = published(all).categories.filter((c) => c.scheme === 'topic').map((c) => c.id);
		const topic = all.categories.filter((c) => c.scheme === 'topic').map((c) => c.id);
		expect(topic.filter((id) => !ids.includes(id))).toEqual(['day-adverbs', 'frequency-adverbs']);
		expect(ids).toEqual(expect.arrayContaining(['countries', 'continents', 'planets']));
	});

	test('topic is a published scheme', () => {
		expect(published(all).schemes.map((s) => s.id)).toEqual(['topic']);
	});

	test('a scheme whose categories have no entries is not published', () => {
		const empty: Classification = {
			schemes: [{ id: 'level', name: 'Levels' }],
			categories: [{ id: 'a1', scheme: 'level', position: 1, name: 'A1', members: [{ text: 'x', pos: 'noun', entryKey: null }] }]
		};
		expect(published(empty)).toEqual({ schemes: [], categories: [] });
	});
});

const pageAt = (path: string, from = files) => {
	const content = from.get(path);
	if (!content) throw new Error(`No page at ${path}`);
	return content;
};

describe('scheme page', () => {
	test('topics lists Spalvos before Mėnesiai, and Šalys with its count', () => {
		const topics = pageAt('categories/topic.html');
		expect(topics).toContain('<h1 id="content" tabindex="-1">Temos</h1>');
		expect(topics.indexOf('>Spalvos</a>')).toBeGreaterThan(0);
		expect(topics.indexOf('>Spalvos</a>')).toBeLessThan(topics.indexOf('>Mėnesiai</a>'));
		expect(topics).toContain('href="../categories/topic/colors.html"');
		expect(topics).toContain('>Šalys</a> <span class="note">40</span>');
		expect(topics).toContain('<a href="../index.html">Žodynas</a>');
	});

	test('topics does not list Šalys when no country has an entry', () => {
		expect(pageAt('categories/topic.html', partial.files)).not.toContain('>Šalys<');
	});
});

describe('category pages', () => {
	test('months lists sausis first and gruodis last, each linking to its entry', () => {
		const months = pageAt('categories/topic/months.html');
		const keys = [...months.matchAll(/<a href="\.\.\/\.\.\/(noun\/[a-z]+)\.html">[^<]+<\/a>/g)].map((m) => m[1]);
		expect(keys).toHaveLength(12);
		expect(keys[0]).toBe('noun/sausis');
		expect(keys.at(-1)).toBe('noun/gruodis');
		expect(months).toContain('<h1 id="content" tabindex="-1">Mėnesiai</h1>');
	});

	test('pets lists katė and leaves out šuo, which has no entry in the release', () => {
		const pets = pageAt('categories/topic/pets.html');
		expect(pets).toMatch(/<a href="\.\.\/\.\.\/noun\/kate\.html">[^<]+<\/a>/);
		expect(pets).not.toContain('šuo');
		expect(pets).not.toContain('noun/suo.html');
	});

	test('pets shows cat next to katė when the release gives that translation, and no translation when it gives none', () => {
		const { entries: fixtureEntries, classification } = readFixture();
		const page = planSite(fixtureEntries, { css, classification }).get('categories/topic/pets.html')!;
		expect(page).toMatch(/<a href="\.\.\/\.\.\/noun\/kate\.html">katė<\/a> <span lang="en">cat<\/span>/);
		expect(page).toMatch(/<a href="\.\.\/\.\.\/noun\/suo\.html">šuo<\/a><\/li>/);
		expect(pageAt('categories/topic/pets.html')).toMatch(/<a href="\.\.\/\.\.\/noun\/kate\.html">katė<\/a> <span lang="en">cat<\/span>/);
		expect(page).toContain('<html lang="lt">');
		expect(page.slice(page.indexOf('<body>'))).not.toContain('lang="lt"');
	});

	test('a category page links back to the index and its scheme', () => {
		const colors = pageAt('categories/topic/colors.html');
		expect(colors).toContain('<a href="../../index.html">Žodynas</a>');
		expect(colors).toContain('<a href="../../categories/topic.html">Temos</a>');
	});

	test('no page exists for an unpublished category', () => {
		expect([...partial.files.keys()].some((path) => path.includes('countries'))).toBe(false);
	});

	test('planets links the third member Žemė to zeme-2, not to the common noun žẽmė', () => {
		const planets = pageAt('categories/topic/planets.html');
		const members = planets.split('<ul class="members">')[1].split('</ul>')[0];
		const links = [...members.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map((m) => [m[1], m[2]]);
		expect(links[2]).toEqual(['../../noun/zeme-2.html', 'Žemė']);
		expect(planets).not.toContain('../../noun/zeme.html');
	});
});

describe('links to categories', () => {
	test('the index links Temos to its scheme page', () => {
		expect(pageAt('index.html')).toContain('<h2>Naršyti pagal</h2>');
		expect(pageAt('index.html')).toContain('<a href="categories/topic.html">Temos</a>');
	});

	test('vyras names Žmonės and Šeima under Temos', () => {
		expect(pageAt('noun/vyras.html')).toContain(
			'<p class="categories">Temos: <a href="../categories/topic/people.html">Žmonės</a>, <a href="../categories/topic/family.html">Šeima</a></p>'
		);
	});

	test('stotìs, a member of an internal list only, has no categories line', () => {
		expect(pageAt('noun/stotis.html')).not.toContain('class="categories"');
	});

	test('the only scheme any page links is Temos (topic)', () => {
		for (const [path, content] of files) {
			if (!path.endsWith('.html')) continue;
			for (const [, target] of content.matchAll(/href="(?:\.\.\/)*categories\/([^/".]+)[/.]/g)) expect(target, path).toBe('topic');
		}
	});

	test('rỹškinti has no categories line', () => {
		expect(pageAt('verb/ryskinti.html')).not.toContain('class="categories"');
	});

	test('an entry does not link a category it is only a missing member of', () => {
		expect(pageAt('adjective/raudonas.html', partial.files)).toContain('categories/topic/colors.html');
		for (const [path, content] of partial.files) {
			if (path.endsWith('.html')) expect(content, path).not.toContain('categories/topic/countries.html');
		}
	});
});

describe('search engine indexing', () => {
	const BASE = 'https://example.org/repo/';

	test('the sitemap lists the scheme and published category pages and no unpublished one', () => {
		const sitemap = planSite(entries, { css, classification: all, baseUrl: BASE }).get('sitemap.xml')!;
		expect(sitemap).toContain(`<loc>${BASE}categories/topic.html</loc>`);
		expect(sitemap).toContain(`<loc>${BASE}categories/topic/colors.html</loc>`);
		expect(sitemap).toContain(`<loc>${BASE}categories/topic/countries.html</loc>`);
		const partialSitemap = planSite(partial.entries, { css, classification: partial.all, baseUrl: BASE }).get('sitemap.xml')!;
		expect(partialSitemap).not.toContain('countries');
	});

	test('every title is still distinct', () => {
		const titles = [...files].filter(([path]) => path.endsWith('.html')).map(([, content]) => content.match(/<title>([^<]*)<\/title>/)![1]);
		expect(new Set(titles).size).toBe(titles.length);
	});

	test('following links from the index reaches every published scheme and category page', () => {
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
		const shown = published(all);
		expect(seen.has('categories/topic.html')).toBe(true);
		for (const category of shown.categories) expect(seen.has(`categories/${category.scheme}/${category.id}.html`), category.id).toBe(true);
	});
});
