import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, describe, expect, test } from 'vitest';

import { NO_CLASSIFICATION } from '../../html/dictionary/categories';
import type { CaseReference } from '../../html/dictionary/data';
import { homeIndex } from '../../html/dictionary/home-index';
import { readCases } from '../../html/dictionary/release';
import { casesPage } from '../../html/dictionary/pages/cases';
import { planSite } from '../../html/dictionary/site';
import { cleanUp, css, fixtureRelease, readFixture, realDictionary, realEntries } from './helpers';

afterAll(cleanUp);

const reference = (): CaseReference => readCases(realDictionary());

/** The real case reference with no description accepted, whatever the data holds. */
const undescribed = (): CaseReference => {
	const copy: CaseReference = JSON.parse(JSON.stringify(reference()));
	for (const entry of copy.cases) delete entry.description;
	return copy;
};

/** The real case reference with a description for the genitive only. */
const described = (): CaseReference => {
	const copy = undescribed();
	copy.cases[1].description = 'Kilmininkas rodo, kieno kas yra.';
	return copy;
};

let site: Map<string, string> | undefined;
const pageOf = (path: string) => {
	site ??= planSite(realEntries(), { css, cases: described(), casesScript: '/* tooltip */' });
	const content = site.get(path);
	if (content === undefined) throw new Error(`No page at ${path}`);
	return content;
};

describe('reading the case reference', () => {
	test('the real release gives the seven cases in order', () => {
		expect(reference().cases.map((c) => c.case)).toEqual(['nominative', 'genitive', 'dative', 'accusative', 'instrumental', 'locative', 'vocative']);
	});

	test('an invalid case file fails the build, naming the file and the path', () => {
		const { dictionary } = fixtureRelease();
		const dir = join(dictionary, 'grammar');
		mkdirSync(dir, { recursive: true });
		const broken = JSON.parse(readFileSync(join(realDictionary(), 'grammar/cases.json'), 'utf8'));
		delete broken.cases[2].numerals;
		writeFileSync(join(dir, 'cases.json'), JSON.stringify(broken));
		expect(() => readCases(dictionary)).toThrow(/grammar\/cases\.json\/cases\/2 must have required property 'numerals'/);
	});

	test('a release without grammar/cases.json fails, naming the file', () => {
		const { dictionary } = fixtureRelease();
		expect(() => readCases(dictionary)).toThrow(/grammar\/cases\.json/);
	});
});

describe('the case page', () => {
	const tableOf = (id: string) => {
		const page = pageOf('cases.html');
		const start = page.indexOf(`<h2 id="${id}">`);
		return page.slice(start, page.indexOf('</table>', start));
	};
	/** The text of every cell of the row of a case and number: `cells('nouns', 'Kilmininkas', 'Daugiskaita')`. */
	const cells = (id: string, name: string, number: 'Vienaskaita' | 'Daugiskaita') => {
		const lines = tableOf(id).split('\n');
		const at = lines.findIndex((l) => l.includes(`<th scope="rowgroup" rowspan="2" class="case-name"><abbr title="${name}">`));
		const line = lines[number === 'Vienaskaita' ? at : at + 1];
		expect(line).toContain(`<abbr title="${number}">`);
		return [...line.matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map((m) => m[1]);
	};
	/** Each column's header as text: `-as / -ias nãmas, kẽlias`. */
	const headers = (id: string) =>
		[...tableOf(id).matchAll(/<th scope="col"[^>]*>([^<]*)<span class="example">(.*?)<\/span><\/th>/g)].map((m) => `${m[1]} ${m[2].replace(/<[^>]+>/g, '')}`);

	test('has four tables: the cases, the nouns, the adjectives and the numerals, and no section per case', () => {
		const page = pageOf('cases.html');
		expect(page).toContain('<h1 id="content" tabindex="-1">Linksniai</h1>');
		expect([...page.matchAll(/<h2 id="([a-z]+)">/g)].map((m) => m[1])).toEqual(['cases', 'nouns', 'adjectives', 'numerals']);
		expect(page.match(/<table /g)).toHaveLength(4);
		expect(page).not.toContain('<section');
	});

	test('the first table gives the full names, without abbreviations', () => {
		expect(tableOf('cases')).not.toContain('<abbr');
	});

	test('the first table has a row per case, with its key as the id that cases.html#genitive opens', () => {
		const rows = [...tableOf('cases').matchAll(/<tr id="([a-z]+)"><th scope="row">([^<]+)<\/th><td>([^<]*)<\/td>/g)].map((m) => [m[1], m[2], m[3]]);
		expect(rows.map((row) => row[0])).toEqual(['nominative', 'genitive', 'dative', 'accusative', 'instrumental', 'locative', 'vocative']);
		expect(rows[1]).toEqual(['genitive', 'Kilmininkas', 'ko? kokio? kokios?']);
		expect(rows[6]).toEqual(['vocative', 'Šauksmininkas', '']);
	});

	test('the noun and adjective tables group their columns by gender, tinting each cell by its gender', () => {
		for (const id of ['nouns', 'adjectives']) {
			expect(tableOf(id)).toContain('class="masculine">Vyriškoji giminė</th>');
			expect(tableOf(id)).toContain('class="feminine start">Moteriškoji giminė</th>');
			expect(tableOf(id)).not.toMatch(/<td>/);
		}
	});

	test('a plural row takes the stronger shade of each gender', () => {
		const lines = tableOf('nouns').split('\n');
		const at = lines.findIndex((l) => l.includes('<abbr title="Kilmininkas">'));
		expect(lines[at]).toContain('<td class="masculine">-o / -io</td>');
		expect(lines[at + 1]).toContain('<td class="masculine plural">-ų / -ių</td>');
		expect(lines[at + 1]).toMatch(/<td class="feminine start plural">/);
	});

	test('the rows go by case, then by number; the case heads both its rows in one cell', () => {
		const table = tableOf('nouns');
		const cases = [...table.matchAll(/<th scope="rowgroup" rowspan="2" class="case-name"><abbr title="[^"]+">([^<]+)<\/abbr><\/th>/g)].map((m) => m[1]);
		expect(cases).toEqual(['V.', 'K.', 'N.', 'G.', 'Įn.', 'Vt.', 'Š.']);
		const numbers = [...table.matchAll(/<th scope="row" class="number"><abbr title="[^"]+">([^<]+)<\/abbr><\/th>/g)].map((m) => m[1]);
		expect(numbers).toEqual(Array(7).fill(['Vien.', 'Daug.']).flat());
		expect(table).toContain('<tr class="case-start"><th scope="rowgroup" rowspan="2" class="case-name"><abbr title="Kilmininkas">K.</abbr></th><th scope="row" class="number"><abbr title="Vienaskaita">Vien.</abbr></th>');
		expect(table).toContain('<tr><th scope="row" class="number"><abbr title="Daugiskaita">Daug.</abbr></th>');
	});

	test('a soft declension shares the column of its hard one: -as / -ias and -us / -ius, each ending once', () => {
		const columns = headers('nouns');
		expect(columns[0]).toBe('-as / -ias nãmas, kẽlias');
		expect(columns).toContain('-us / -ius tur̃gus, skaĩčius');
		expect(columns.some((column) => column.startsWith('-ias'))).toBe(false);
		const as = columns.indexOf('-as / -ias nãmas, kẽlias');
		expect(cells('nouns', 'Vardininkas', 'Vienaskaita')[as]).toBe('-as / -ias');
		expect(cells('nouns', 'Vardininkas', 'Daugiskaita')[as]).toBe('-ai / -iai');
		expect(cells('nouns', 'Kilmininkas', 'Vienaskaita')[as]).toBe('-o / -io');
		expect(cells('nouns', 'Kilmininkas', 'Daugiskaita')[columns.indexOf('-us / -ius tur̃gus, skaĩčius')]).toBe('-ų / -ių');
		expect(cells('nouns', 'Vietininkas', 'Vienaskaita')[columns.indexOf('-us / -ius tur̃gus, skaĩčius')]).toBe('-uje / -iuje');
	});

	test('the -uo column gives akmuõ with the genitive -ens', () => {
		const at = headers('nouns').indexOf('-uo akmuõ');
		expect(at).toBeGreaterThan(0);
		expect(cells('nouns', 'Kilmininkas', 'Vienaskaita')[at]).toBe('-ens');
	});

	test('-a / -ia share a column, and -ė / -is of gãtvė and širdìs share one, linking gãtvė to its entry', () => {
		const columns = headers('nouns');
		expect(columns.filter((column) => column.startsWith('-a / -ia'))).toHaveLength(1);
		expect(tableOf('nouns')).toContain('<a href="noun/gatve.html">gãtvė</a>');
		const at = columns.findIndex((column) => column.startsWith('-ė / -is gãtvė, '));
		expect(at).toBeGreaterThan(0);
		expect(columns.some((column) => /^-is .*šird/.test(column))).toBe(false);
		expect(cells('nouns', 'Kilmininkas', 'Vienaskaita')[at]).toBe('-ės / -ies');
		expect(cells('nouns', 'Kilmininkas', 'Daugiskaita')[at]).toBe('-ių');
		expect(cells('nouns', 'Naudininkas', 'Daugiskaita')[at]).toBe('-ėms / -ims');
	});

	test('the -as / -ias adjective columns give the dative -am / -iam, -iems and -ai / -iai, -oms / -ioms', () => {
		const columns = headers('adjectives');
		const masculine = columns.indexOf('-as / -ias gẽras, žãlias');
		const feminine = columns.indexOf('-a / -ia gẽras, žãlias');
		expect([cells('adjectives', 'Naudininkas', 'Vienaskaita')[masculine], cells('adjectives', 'Naudininkas', 'Daugiskaita')[masculine]]).toEqual(['-am / -iam', '-iems']);
		expect([cells('adjectives', 'Naudininkas', 'Vienaskaita')[feminine], cells('adjectives', 'Naudininkas', 'Daugiskaita')[feminine]]).toEqual(['-ai / -iai', '-oms / -ioms']);
	});

	test('two endings of a cell, as in the plural of dìdelis, are joined by a slash', () => {
		const at = headers('adjectives').indexOf('-is dìdelis');
		expect(cells('adjectives', 'Vardininkas', 'Daugiskaita')[at]).toBe('-iai / -i');
	});

	test('the numerals table gives the genitive of one and of two to nine by gender', () => {
		expect(cells('numerals', 'Kilmininkas', 'Vienaskaita')).toEqual(['víeno', 'vienõs']);
		expect(cells('numerals', 'Kilmininkas', 'Daugiskaita')).toEqual(['dviejų̃–devynių̃', 'dviejų̃–devynių̃']);
	});

	test('shows only an accepted description, in a column of the first table', () => {
		const table = tableOf('cases');
		expect(table).toContain('<th scope="col">Vartojimas</th>');
		expect(table).toContain('<td>Kilmininkas rodo, kieno kas yra.</td>');
		expect(table).toContain('<tr id="locative"><th scope="row">Vietininkas</th><td>kur? kokiame? kokioje?</td><td></td></tr>');
	});

	test('with no description accepted, the first table has no description column', () => {
		const page = casesPage(undescribed());
		expect(page).not.toContain('Vartojimas');
	});

	test('the home page gets its address only when the release has the case reference', () => {
		const release = { entries: realEntries(), classification: NO_CLASSIFICATION, sentences: [] };
		expect(homeIndex({ ...release, cases: described() }, 'zodynas/').casesPath).toBe('zodynas/cases.html');
		expect(homeIndex(release, 'zodynas/').casesPath).toBeUndefined();
	});
});

describe('case links on an entry page', () => {
	test('every case row header of výras links to its section of the case page', () => {
		const page = pageOf('noun/vyras.html');
		expect(page).toContain('<th scope="row"><a href="../cases.html#genitive" data-case="genitive"><abbr title="Kilmininkas">K.</abbr></a></th>');
		expect(page).toContain('<th scope="row"><a href="../cases.html#vocative" data-case="vocative"><abbr title="Šauksmininkas">Š.</abbr></a></th>');
	});

	test('the notes of described cases go once into the page, and the page loads the tooltip script', () => {
		const page = pageOf('noun/vyras.html');
		expect(page.match(/<template id="case-notes">/g)).toHaveLength(1);
		expect(page).toContain('<div data-case="genitive"><strong>Kilmininkas</strong> <span class="questions">ko? kokio? kokios?</span><p>Kilmininkas rodo, kieno kas yra.</p></div>');
		expect(page).not.toContain('<div data-case="dative">');
		expect(page).toContain('<script type="module" src="../cases.js"></script>');
	});

	test('with no description accepted, a page has links but no notes and no tooltip script', () => {
		const page = planSite(realEntries(), { css, cases: undescribed(), casesScript: '' }).get('noun/vyras.html')!;
		expect(page).toContain('data-case="genitive"');
		expect(page).not.toContain('case-notes');
		expect(page).not.toContain('cases.js');
	});

	test('nãmas links K. (Kilmininkas) in its table', () => {
		const page = pageOf('noun/namas.html');
		const link = '<th scope="row"><a href="../cases.html#genitive" data-case="genitive"><abbr title="Kilmininkas">K.</abbr></a></th>';
		expect(page.split(link)).toHaveLength(2);
	});

	test('the participle uždarýtas links its case rows', () => {
		expect(pageOf('participle/uzdarytas.html')).toContain('data-case="locative"><abbr title="Vietininkas">Vt.</abbr></a>');
	});

	test('the verb rỹškinti links no person row, since aš is no case', () => {
		const page = pageOf('verb/ryskinti.html');
		expect(page).toContain('<th scope="row">aš <span class="note">1 asm. vns.</span></th>');
		expect(page).not.toContain('data-case=');
	});

	test('a preposition links the cases it governs and keeps their questions', () => {
		const { entries, classification } = readFixture();
		const page = planSite(entries, { css, classification, cases: reference() }).get('preposition/po.html')!;
		const facts = page.match(/<p class="facts">.*<\/p>/)![0];
		for (const [c, text] of [['genitive', 'kilmininkas'], ['accusative', 'galininkas'], ['instrumental', 'įnagininkas']])
			expect(facts).toContain(`<a href="../cases.html#${c}" data-case="${c}">${text}</a> (`);
		expect(facts).toContain('(ko?)');
	});

	test('without a case reference, case names stay plain text', () => {
		expect(planSite(realEntries(), { css }).get('noun/vyras.html')).not.toContain('data-case=');
	});
});
