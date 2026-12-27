import { afterAll, describe, expect, test } from 'vitest';

import type { ReleaseEntry } from '../../html/dictionary/data';
import { toEntry } from '../../html/dictionary/release';
import { planSite } from '../../html/dictionary/site';
import { cleanUp, css, realEntries } from './helpers';

afterAll(cleanUp);

let site: Map<string, string> | undefined;
const pageOf = (path: string) => (site ??= planSite(realEntries(), { css, deckScript: 'export{}' })).get(path)!;
const formsOf = (page: string) => page.split('<h2 id="forms">')[1].split('</section>')[0];

const entry = (fields: Partial<ReleaseEntry>) =>
	toEntry({
		key: 'noun/proga',
		id: 'p',
		pos: 'noun',
		baseForm: 'progà',
		plain: 'proga',
		stressedForms: ['progà'],
		plainForms: ['proga'],
		facts: [],
		tables: [],
		participles: [],
		idioms: [],
		derivedNouns: [],
		categories: [],
		...fields
	});

const declension = (cells: Record<string, Record<string, string>>) => ({ title: 'declension', titleText: null, rows: ['nominative'], columns: ['singular'], cells });

describe('marks the deck script reads', () => {
	test('the section Formos names the entry, its base form and a noun’s gender, and each filled cell its key', () => {
		const page = pageOf('noun/gatve.html');
		expect(page).toContain('<section data-word="noun/gatve" data-base="gãtvė" data-gender="feminine">\n<h2 id="forms">');
		const cells = [...formsOf(page).matchAll(/<td data-cell="([^"]+)"[^>]*><span class="stressed">([^<]+)<\/span>/g)].map((m) => [m[1], m[2]]);
		expect(cells).toHaveLength(14);
		expect(cells).toContainEqual(['declension.plural.genitive', 'gãtvių']);
		expect(cells[0]).toEqual(['declension.singular.nominative', 'gãtvė']);
	});

	test('a cell with two stressed forms keeps them as the release joins them, and gives their one plain spelling once', () => {
		expect(formsOf(pageOf('noun/abatija.html'))).toContain('<td data-cell="declension.singular.nominative" class="feminine"><span class="stressed">abatijà, abãtija</span><span class="plain"> abatija</span></td>');
	});

	test('a gendered table keys its cells by gender and number, and a comparative keeps its word out of the title text', () => {
		const page = pageOf('adjective/aiskus.html');
		expect(formsOf(page)).toContain('<td data-cell="declension.masculine.singular.nominative" class="masculine"><span class="stressed">aiškùs</span>');
		expect(page).toContain('Aukštesnysis laipsnis<span class="title-word">: <span class="stressed">aiškèsnis</span>');
	});

	test('the page loads the deck script from the root and holds the hidden mount with the address of the deck list', () => {
		const page = pageOf('noun/gatve.html');
		expect(page).toContain('<script type="module" src="../decks.js"></script>');
		expect(page).toContain('<div id="deck" class="deck" data-decks="../../practice/#/decks" hidden></div>\n<section data-word="noun/gatve"');
		expect(site!.get('decks.js')).toBe('export{}');
	});

	test('without the deck script a page has no menu, no mount and no script of the spelling; without tables it has the menu for the switch alone', () => {
		const without = planSite(realEntries(), { css }).get('noun/gatve.html')!;
		expect(without).not.toContain('decks.js');
		expect(without).not.toContain('id="deck"');
		expect(without).not.toContain('id="word-menu"');
		expect(without).not.toContain('data-stress');
		const bare = planSite([entry({})], { css, deckScript: 'export{}' }).get('noun/proga.html')!;
		expect(bare).toContain('src="../decks.js"');
		expect(bare).toContain('id="word-menu"');
		expect(bare).not.toContain('id="deck"');
	});

	test('two tables giving one cell key fail the build, naming the entry', () => {
		const twice = entry({ tables: [declension({ singular: { nominative: 'progà' } }), declension({ singular: { nominative: 'próga' } })] });
		expect(() => planSite([twice], { css })).toThrow('noun/proga: two tables give the cell key declension.singular.nominative');
	});

	test('a cell that does not split into forms at a comma and a space fails the build', () => {
		const broken = entry({ tables: [declension({ singular: { nominative: 'progà,próga' } })] });
		expect(() => planSite([broken], { css })).toThrow('noun/proga: the cell declension.singular.nominative does not split');
	});
});
