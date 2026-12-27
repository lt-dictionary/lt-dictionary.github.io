import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, describe, expect, test } from 'vitest';

import { NO_CLASSIFICATION } from '../../html/dictionary/categories';
import type { Diminutives } from '../../html/dictionary/data';
import { declensionOf, readGeneratorData } from '../../html/dictionary/diminutives/data';
import { homeIndex } from '../../html/dictionary/home-index';
import { diminutivesPage, generatorData } from '../../html/dictionary/pages/diminutives';
import { readDiminutives } from '../../html/dictionary/release';
import { planSite } from '../../html/dictionary/site';
import { SEARCH_PLACE_SCRIPT } from '../../shared/search-place';
import { cleanUp, css, fixtureRelease, readFixture, realDictionary, realEntries } from './helpers';

afterAll(cleanUp);

const release = (): Diminutives => readDiminutives(realDictionary());

describe('reading the diminutives', () => {
	/** The fixture release with the real files of diminutives, one of them edited. */
	function edited(name: 'diminutives' | 'formed-diminutives', edit: (json: any) => void): string {
		const { dictionary } = fixtureRelease();
		mkdirSync(join(dictionary, 'grammar'), { recursive: true });
		for (const file of ['diminutives', 'formed-diminutives']) {
			const json = JSON.parse(readFileSync(join(realDictionary(), `grammar/${file}.json`), 'utf8'));
			if (file === name) edit(json);
			writeFileSync(join(dictionary, `grammar/${file}.json`), JSON.stringify(json));
		}
		return dictionary;
	}

	test('an invalid file fails the build, naming the file and the path', () => {
		expect(() => readDiminutives(edited('diminutives', (json) => delete json.suffixes[1].stem))).toThrow(/grammar\/diminutives\.json\/suffixes\/1 must have required property 'stem'/);
		expect(() => readDiminutives(edited('formed-diminutives', (json) => (json['noun/katinas'] = {})))).toThrow(/grammar\/formed-diminutives\.json\/noun~1katinas must NOT have fewer than 1 properties/);
	});

	test('a release without the files fails, naming the first', () => {
		expect(() => readDiminutives(fixtureRelease().dictionary)).toThrow(/grammar\/diminutives\.json/);
	});
});

describe('the diminutives page', () => {
	const { reference } = release();
	const page = diminutivesPage(reference, { generator: true });
	const text = (markup: string) => markup.replace(/<[^>]+>/g, '');
	const tableOf = (id: string) => {
		const start = page.indexOf(`<h2 id="${id}">`);
		return page.slice(start, page.indexOf('</table>', start));
	};
	const headers = (id: string) => [...tableOf(id).matchAll(/<th scope="col">(.*?)<\/th>/g)].map((m) => text(m[1]));
	const rowNames = (id: string) => [...tableOf(id).matchAll(/<th scope="row">(.*?)<\/th>/g)].map((m) => text(m[1]));
	const line = (id: string, row: string) =>
		tableOf(id)
			.split('\n')
			.find((l) => l.includes('<th scope="row">') && text(l.slice(0, l.indexOf('</th>'))) === row)!;
	/** The cells of a row as text, the examples of one cell parted by a bar. */
	const cells = (id: string, row: string) => [...line(id, row).matchAll(/<td>(.*?)<\/td>/g)].map((m) => text(m[1].replaceAll('</div><div>', ' | ')));

	test('has the generator and the three tables in this order', () => {
		expect([...page.matchAll(/<h2 id="[a-z-]+">([^<]+)<\/h2>/g)].map((m) => m[1])).toEqual(['Mažybinių žodžių generatorius', 'Priesagos', 'Vyriškosios giminės žodžiai', 'Moteriškosios giminės žodžiai']);
		expect(page.indexOf(SEARCH_PLACE_SCRIPT)).toBeLessThan(page.indexOf('<link rel="stylesheet"'));
	});

	test('without the generator starts with Priesagos and loads no script of its own', () => {
		const tables = diminutivesPage(reference, { generator: false });
		expect(tables).toContain('Mažybiniai žodžiai</h1>\n<h2 id="suffixes">');
		for (const absent of ['diminutives.js', '<template', SEARCH_PLACE_SCRIPT]) expect(tables).not.toContain(absent);
	});

	test('the table of the suffixes says what each is added to and changes, with examples', () => {
		expect(headers('suffixes')).toEqual(['Priesaga', 'Kamienas', 'Priebalsiai', 'Kirčiuotė', 'Pavyzdžiai']);
		expect(rowNames('suffixes')).toEqual(['-elis, -elė', '-ėlis, -ėlė', '-utis, -utė', '-iutis, -iutė', '-ytis, -ytė', '-ukas', '-iukas']);
		expect(cells('suffixes', '-elis, -elė')).toEqual(['vieno skiemens', '', '2', 'nãmas virsta namẽlis | rankà virsta rankẽlė']);
		expect(cells('suffixes', '-ėlis, -ėlė')).toEqual(['dviejų ar daugiau skiemenų', '', '2', 'kãtinas virsta katinė̃lis | valandà virsta valandė̃lė']);
		expect(cells('suffixes', '-ytis, -ytė')[2]).toBe('1');
		expect(cells('suffixes', '-iukas')).toEqual(['bet koks', 't virsta č, d virsta dž', '2', 'gaidỹs virsta gaidžiùkas | katė̃ virsta kačiùkas (jauniklis)']);
	});

	test('the columns of the words are headed by the endings of their words', () => {
		expect(headers('masculine-nouns')).toEqual(['Daiktavardis', '-elis, -ėlis', '-utis', '-ytis', '-ukas, -iukas']);
		expect(headers('feminine-nouns')).toEqual(['Daiktavardis', '-elė, -ėlė', '-utė, -iutė', '-ytė', '-iukas']);
	});

	test('a cell shows the words in use and is empty without one', () => {
		expect(cells('masculine-nouns', 'nãmas')).toEqual(['namẽlis', 'namùtis', '', 'namùkas']);
		expect(cells('feminine-nouns', 'katė̃')).toEqual(['katẽlė', '', 'katýtė', 'kačiùkas (jauniklis)']);
		expect(cells('masculine-nouns', 'brólis')).toEqual(['brolẽlis', '', 'brolýtis', 'broliùkas']);
	});

	test('the rows follow the Lithuanian alphabet: šáukštas after every noun in s', () => {
		const names = rowNames('masculine-nouns');
		const letters = names.map((name) => name[0]);
		expect(names.indexOf('šáukštas')).toBeGreaterThan(letters.lastIndexOf('s'));
		expect(letters.lastIndexOf('s')).toBeGreaterThan(-1);
		expect(letters.indexOf('t')).toBeGreaterThan(names.indexOf('šáukštas'));
	});

	test('a word links to its entry page when it has one', () => {
		const row = line('feminine-nouns', 'katė̃');
		expect(row).toContain('<a href="noun/kate.html">katė̃</a>');
		expect(row).toContain('<a href="noun/kaciukas.html">kačiùkas</a>');
		expect(row).toContain('<td>katẽlė</td>');
	});
});

describe('the generator’s data', () => {
	const data = generatorData(release());

	test('a noun has its words in use and those the rules form, in the order of the suffixes', () => {
		expect(data.nouns['noun/katinas.html']).toEqual({ used: [{ text: 'katinė̃lis' }, { text: 'katinùkas' }], formed: ['katinùtis', 'katinýtis'] });
		expect(data.nouns['noun/gatve.html']).toEqual({ formed: ['gatvẽlė', 'gatvùtė', 'gatvýtė'] });
		expect(data.nouns['noun/kate.html']).toEqual({
			used: [{ text: 'katẽlė' }, { text: 'katýtė' }, { text: 'kačiùkas', page: 'noun/kaciukas.html', young: true }],
			formed: ['katùtė']
		});
		expect(data.nouns['noun/langas.html'].formed).toEqual(expect.arrayContaining(['langùkas', 'langiùkas']));
	});

	test('names published nouns only, none with plural forms only', () => {
		const pages = new Set(realEntries().map((entry) => `${entry.key}.html`));
		expect(Object.keys(data.nouns).filter((page) => !pages.has(page))).toEqual([]);
		expect(data.nouns).not.toHaveProperty(['noun/zirkles.html']);
	});

	test('a version the script does not know is refused', () => {
		expect(readGeneratorData(JSON.parse(JSON.stringify(data))).version).toBe(1);
		expect(() => readGeneratorData({ ...data, version: 2 })).toThrow(/version of the diminutives: 2/);
		expect(() => readGeneratorData(null)).toThrow();
	});

	test('a word’s forms come from its ending', () => {
		const { gender, forms } = declensionOf('katinė̃lis', data.declensions);
		expect(gender).toBe('masculine');
		expect(forms).toMatchObject({ 'declension.singular.nominative': 'katinė̃lis', 'declension.singular.genitive': 'katinė̃lio', 'declension.singular.instrumental': 'katinėliù', 'declension.plural.accusative': 'katinėliùs' });
		expect(Object.keys(forms)).toHaveLength(14);
		expect(declensionOf('vėjùkas', data.declensions).forms['declension.singular.vocative']).toBe('vėjùk');
		expect(declensionOf('rankýtė', data.declensions).gender).toBe('feminine');
	});

	test('the forms of a word with an entry equal the table of its entry page', () => {
		const entries = new Map(realEntries().map((entry) => [entry.key, entry]));
		const words = Object.values(data.nouns).flatMap(({ used = [] }) => used.filter(({ page }) => page));
		expect(words.length).toBeGreaterThan(30);
		for (const { text, page } of words) {
			const [table] = entries.get(page!.replace('.html', ''))!.display.tables;
			const forms = Object.fromEntries(table.columns.flatMap((column) => table.rows.map((row) => [`${table.title}.${column}.${row}`, table.cells[column][row]])));
			expect(declensionOf(text, data.declensions).forms, text).toEqual(forms);
		}
	});

	test('every word of the file has a declension', () => {
		for (const { used = [], formed = [] } of Object.values(data.nouns)) for (const word of [...used.map(({ text }) => text), ...formed]) expect(() => declensionOf(word, data.declensions), word).not.toThrow();
	});
});

test('the site has the page only with the release’s diminutives, and the generator’s files only with its script', () => {
	const { entries } = readFixture();
	const index = { entries, classification: NO_CLASSIFICATION, sentences: [] };
	const diminutives = release();
	const names = (options: Parameters<typeof planSite>[1]) => [...planSite(entries, options).keys()].filter((path) => path.startsWith('diminutives'));
	expect(names({ css, diminutives, diminutivesScript: '' })).toEqual(['diminutives.html', 'diminutives.js', 'diminutives.json']);
	expect(names({ css, diminutives })).toEqual(['diminutives.html']);
	expect(names({ css })).toEqual([]);
	expect(homeIndex({ ...index, diminutives }, 'zodynas/').diminutivesPath).toBe('zodynas/diminutives.html');
	expect(homeIndex(index, 'zodynas/').diminutivesPath).toBeUndefined();
});
