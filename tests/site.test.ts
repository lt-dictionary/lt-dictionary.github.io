import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';

import { toEntry, readReleases } from '../src/release';
import { groupByLetter, planSite, writeSite } from '../src/site';
import { cleanUp, css, fixtureRelease, realEntries, tempDir } from './helpers';

afterEach(cleanUp);

/** What the build does: read both releases, and only when they are readable, generate. */
function build({ dictionary, categories }: { dictionary: string; categories: string }, out: string): void {
	const { entries, classification } = readReleases(dictionary, categories);
	writeSite(planSite(entries, { css, classification }), out);
}

function previousBuild(): string {
	const out = join(tempDir(), 'dist');
	mkdirSync(out);
	writeFileSync(join(out, 'index.html'), 'previous build');
	return out;
}

describe('building from the public releases', () => {
	test('writes a page per entry of the fixture release', () => {
		const out = join(tempDir(), 'dist');
		build(fixtureRelease(), out);
		expect(existsSync(join(out, 'adjective/aiskus.html'))).toBe(true);
		expect(existsSync(join(out, 'preposition/po.html'))).toBe(true);
		expect(existsSync(join(out, 'categories/topic/pets.html'))).toBe(true);
	});

	test('an entry file without a base form fails the build with its name and leaves the previous build untouched', () => {
		const out = previousBuild();
		const broken = fixtureRelease({ 'lt-dictionary/entries/adjective/aiskus.json': ({ baseForm: _, ...json }) => json });
		expect(() => build(broken, out)).toThrow(/entries\/adjective\/aiskus\.json .*baseForm/);
		expect(readFileSync(join(out, 'index.html'), 'utf8')).toBe('previous build');
	});

	test('leaves the previous build untouched when a release folder is missing', () => {
		const out = previousBuild();
		const { categories } = fixtureRelease();
		expect(() => build({ dictionary: join(tempDir(), 'missing'), categories }, out)).toThrow(/No dictionary release/);
		const { dictionary } = fixtureRelease();
		expect(() => build({ dictionary, categories: join(tempDir(), 'missing') }, out)).toThrow(/No categories release/);
		expect(readFileSync(join(out, 'index.html'), 'utf8')).toBe('previous build');
	});

	test('leaves the previous build untouched when the site is over the size limit', () => {
		const out = previousBuild();
		const files = new Map([['index.html', 'x'.repeat(2048)]]);
		expect(() => writeSite(files, out, 1024)).toThrow(/over the 0.00 MB limit/);
		expect(readFileSync(join(out, 'index.html'), 'utf8')).toBe('previous build');
		expect(existsSync(`${out}.staging`)).toBe(false);
	});

	test('reports the number of files and their size', () => {
		const result = writeSite(new Map([['a.html', 'abc'], ['b/c.html', 'de']]), join(tempDir(), 'dist'));
		expect(result).toEqual({ files: 2, bytes: 5 });
	});
});

describe('host files', () => {
	test('the root has index.html, 404.html, .nojekyll and the stylesheet', () => {
		const files = planSite(realEntries(), { css });
		for (const path of ['index.html', '404.html', '.nojekyll', 'site.css']) expect(files.has(path)).toBe(true);
		expect(files.get('.nojekyll')).toBe('');
	});

	test('the not-found page says so in English and links to the index', () => {
		const page = planSite(realEntries(), { css }).get('404.html')!;
		expect(page).toContain('<h1 id="content" tabindex="-1">Page not found</h1>');
		expect(page).toContain('href="index.html"');
	});

	test('the not-found page links to the index absolutely when the site address is known', () => {
		const page = planSite(realEntries(), { css, baseUrl: 'https://example.org/repo' }).get('404.html')!;
		expect(page).toContain('href="https://example.org/repo/index.html"');
	});

	test('the not-found page carries its stylesheet inline', () => {
		const page = planSite(realEntries(), { css }).get('404.html')!;
		expect(page).toContain(`<style>${css}</style>`);
		expect(page).not.toContain('site.css');
	});
});

describe('alphabetical index', () => {
	const index = () => planSite(realEntries(), { css }).get('index.html')!;
	const letterLinks = () => [...index().matchAll(/<a href="letters\/([^"]+)\.html" lang="lt">/g)].map((m) => decodeURIComponent(m[1]));

	test('lists č and ž as letters of their own, after c and z', () => {
		const letters = letterLinks();
		expect(letters).toContain('č');
		expect(letters).toContain('ž');
		if (letters.includes('c')) expect(letters.indexOf('č')).toBeGreaterThan(letters.indexOf('c'));
		if (letters.includes('z')) expect(letters.indexOf('ž')).toBeGreaterThan(letters.indexOf('z'));
	});

	test('leaves out a letter no entry starts with', () => {
		expect(letterLinks()).not.toContain('ų');
	});

	test('links to letter files named by the letter, percent-encoded', () => {
		expect(index()).toContain('href="letters/%C4%8D.html"');
		expect(planSite(realEntries(), { css }).has('letters/č.html')).toBe(true);
	});

	test('the k page lists kìtas (adjective) right before kìtas (pronoun) when the release holds both', () => {
		const kitas = { key: 'adjective/kitas', id: 'a', pos: 'adjective', baseForm: 'kìtas', plain: 'kitas', checked: true, facts: [], tables: [], participles: [], idioms: [], categories: [] };
		const entries = [toEntry({ ...kitas, key: 'pronoun/kitas', pos: 'pronoun', baseForm: 'kitas' }), toEntry(kitas), toEntry({ ...kitas, key: 'noun/kitis', baseForm: 'kìtis', plain: 'kitis' })];
		const page = planSite(entries, { css }).get('letters/k.html')!;
		const links = [...page.matchAll(/href="\.\.\/([a-z]+\/[a-z0-9-]+)\.html"/g)].map((m) => m[1]);
		expect(links).toEqual(['adjective/kitas', 'pronoun/kitas', 'noun/kitis']);
	});

	test('a letter page line carries forms not checked for an unchecked entry and no mark for a checked one', () => {
		const base = { id: 'v', pos: 'noun', facts: [], tables: [], participles: [], idioms: [], categories: [] };
		const vyras = toEntry({ ...base, key: 'noun/vyras', baseForm: 'výras', plain: 'vyras', checked: false });
		const vanduo = toEntry({ ...base, key: 'noun/vanduo', baseForm: 'vanduõ', plain: 'vanduo', checked: true });
		const page = planSite([vyras, vanduo], { css }).get('letters/v.html')!;
		const line = (key: string) => page.split('<li>').find((l) => l.includes(`${key}.html`))!;
		expect(line('noun/vyras')).toContain('<span class="note unverified">forms not checked</span>');
		expect(line('noun/vanduo')).not.toContain('not checked');
	});

	test('the s page lists no entry starting with š', () => {
		const letter = groupByLetter(realEntries()).find((l) => l.letter === 's')!;
		expect(letter.entries.some((entry) => entry.baseForm.toLowerCase().startsWith('š'))).toBe(false);
	});

	test('a letter within the limit lists its entries directly', () => {
		const s = groupByLetter(realEntries()).find((l) => l.letter === 's')!;
		expect(s.beginnings).toBeUndefined();
		const page = planSite(realEntries(), { css }).get('letters/s.html')!;
		expect(page.match(/<li><a href="\.\.\/(?!index|letters)/g)).toHaveLength(s.entries.length);
	});

	test('a letter over the limit lists two-letter beginnings, and the entries are on their pages', () => {
		const many = Array.from({ length: 800 }, (_, i) => {
			const baseForm = `${i % 2 ? 'pa' : 'pe'}${String.fromCharCode(97 + (i % 26))}${i}`;
			const key = `noun/x${i}`;
			return toEntry({ key, id: key, pos: 'noun', baseForm, plain: baseForm, facts: [], tables: [], participles: [], idioms: [], categories: [] });
		});
		const files = planSite(many, { css });
		const letter = files.get('letters/p.html')!;
		expect(letter).toContain('href="../letters/p/pa.html"');
		expect(letter).toContain('href="../letters/p/pe.html"');
		expect(letter).not.toContain('noun/x1.html');
		const pa = files.get('letters/p/pa.html')!;
		expect(pa.match(/<li><a href="\.\.\/\.\.\/noun\//g)).toHaveLength(400);
		expect(files.get('noun/x1.html')).toContain('href="../letters/p/pa.html"');
	});
});
