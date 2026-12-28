import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';

import { NO_CLASSIFICATION } from '../../html/dictionary/categories';
import { homeIndex } from '../../html/dictionary/home-index';
import { toEntry, readReleases } from '../../html/dictionary/release';
import { groupByLetter, planSite } from '../../html/dictionary/site';
import { writeSite } from '../../shared/write';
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
	test('writes paieska.json with one record per entry page, and none for an entry left out of the release', () => {
		const release = fixtureRelease();
		rmSync(join(release.dictionary, 'entries/noun/kate.json'));
		const out = join(tempDir(), 'dist');
		build(release, out);
		const index = JSON.parse(readFileSync(join(out, 'paieska.json'), 'utf8'));
		const { entries } = readReleases(release.dictionary, release.categories);
		expect(index.entries).toHaveLength(entries.length);
		expect(index.entries.map((r: { u: string }) => r.u).sort()).toEqual(entries.map((e) => `${e.key}.html`).sort());
		expect(index.entries.some((r: { u: string }) => r.u === 'noun/kate.html')).toBe(false);
	});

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
	test('the website folder has the search index and the stylesheet, no index page, and none of the files the site root provides', () => {
		const files = planSite(realEntries(), { css });
		for (const path of ['paieska.json', 'site.css']) expect(files.has(path)).toBe(true);
		for (const path of ['index.html', '404.html', '.nojekyll', 'robots.txt']) expect(files.has(path)).toBe(false);
	});

	test('the letter page for a lists aiškùs with the part of speech būdvardis', () => {
		const page = planSite(realEntries(), { css }).get('letters/a.html')!;
		expect(page).toContain('<a href="../adjective/aiskus.html">aiškus</a> <span class="note">būdvardis</span>');
	});
});

describe('the letters of the home page', () => {
	const letters = () => homeIndex({ entries: realEntries(), classification: NO_CLASSIFICATION, sentences: [] }, 'zodynas/').letters;
	const letterLinks = () => letters().map(({ text }) => text.toLowerCase());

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

	test('each leads to the letter file of that letter', () => {
		const files = planSite(realEntries(), { css });
		expect(letters()).toContainEqual({ text: 'Č', path: 'zodynas/letters/č.html' });
		for (const { path } of letters()) expect(files.has(path.slice('zodynas/'.length)), path).toBe(true);
	});

	test('the k page lists kìtas (adjective) right before kìtas (pronoun) when the release holds both', () => {
		const kitas = { key: 'adjective/kitas', id: 'a', pos: 'adjective', baseForm: 'kìtas', plain: 'kitas', stressedForms: ['kìtas'], plainForms: ['kitas'], facts: [], tables: [], participles: [], idioms: [], derivedNouns: [], categories: [] };
		const entries = [
			toEntry({ ...kitas, key: 'pronoun/kitas', pos: 'pronoun', baseForm: 'kitas', stressedForms: ['kitas'] }),
			toEntry(kitas),
			toEntry({ ...kitas, key: 'noun/kitis', baseForm: 'kìtis', plain: 'kitis', stressedForms: ['kìtis'], plainForms: ['kitis'] })
		];
		const page = planSite(entries, { css }).get('letters/k.html')!;
		const links = [...page.matchAll(/href="\.\.\/([a-z]+\/[a-z0-9-]+)\.html">([^<]+)</g)].map((m) => [m[1], m[2]]);
		expect(links).toEqual([['adjective/kitas', 'kitas'], ['pronoun/kitas', 'kitas'], ['noun/kitis', 'kitis']]);
	});

	test('the s page lists no entry starting with š', () => {
		const letter = groupByLetter(realEntries()).find((l) => l.letter === 's')!;
		expect(letter.entries.some((entry) => entry.baseForm.toLowerCase().startsWith('š'))).toBe(false);
	});

	test('a letter within the limit lists its entries directly', () => {
		const d = groupByLetter(realEntries()).find((l) => l.letter === 'd')!;
		expect(d.beginnings).toBeUndefined();
		const page = planSite(realEntries(), { css }).get('letters/d.html')!;
		expect(page.match(/<li><a href="\.\.\/(?!index|letters|\.\.\/)/g)).toHaveLength(d.entries.length);
	});

	test('a letter over the limit lists two-letter beginnings, and the entries are on their pages', () => {
		const many = Array.from({ length: 800 }, (_, i) => {
			const baseForm = `${i % 2 ? 'pa' : 'pe'}${String.fromCharCode(97 + (i % 26))}${i}`;
			const key = `noun/x${i}`;
			return toEntry({ key, id: key, pos: 'noun', baseForm, plain: baseForm, stressedForms: [baseForm], plainForms: [baseForm], facts: [], tables: [], participles: [], idioms: [], derivedNouns: [], categories: [] });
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
