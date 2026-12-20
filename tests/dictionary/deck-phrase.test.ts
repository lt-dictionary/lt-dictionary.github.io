import { describe, expect, test } from 'vitest';

import { findWord, type Noun, phraseCards, repeatedAt, type WordCells } from '../../html/dictionary/deck/phrase';

const CASES = ['nominative', 'genitive', 'dative', 'accusative', 'instrumental', 'locative', 'vocative'];
const GATVE_FORMS: Record<string, string[]> = {
	singular: ['gãtvė', 'gãtvės', 'gãtvei', 'gãtvę', 'gatvè', 'gãtvėje', 'gãtve'],
	plural: ['gãtvės', 'gãtvių', 'gãtvėms', 'gatvès', 'gãtvėmis', 'gãtvėse', 'gãtvės']
};
const gatve: Noun = {
	entry: 'noun/gatve',
	baseForm: 'gãtvė',
	gender: 'feminine',
	cells: ['singular', 'plural'].flatMap((number) => CASES.map((c, i) => ({ cell: `declension.${number}.${c}`, label: `${number} ${c}`, forms: [GATVE_FORMS[number][i]] })))
};

/** `tàs` has no vocative; only the feminine cells the tests read are filled. */
const tas: WordCells = {
	entry: 'pronoun/tas',
	cells: Object.fromEntries(CASES.slice(0, 6).flatMap((c) => [[`declension.feminine.singular.${c}`, [`t-s-${c}`]], [`declension.feminine.plural.${c}`, [`t-p-${c}`]]]))
};
tas.cells['declension.feminine.singular.nominative'] = ['tà'];
tas.cells['declension.feminine.plural.genitive'] = ['tų̃'];

const naujas: WordCells = {
	entry: 'adjective/naujas',
	cells: Object.fromEntries(['singular', 'plural'].flatMap((n) => CASES.map((c) => [`declension.feminine.${n}.${c}`, [`n-${n}-${c}`]])))
};
naujas.cells['declension.feminine.singular.nominative'] = ['naujà'];
naujas.cells['declension.feminine.plural.genitive'] = ['naujų̃'];
naujas.cells['declension.feminine.singular.vocative'] = ['naujà'];

const platus: WordCells = {
	entry: 'adjective/platus',
	cells: Object.fromEntries(['singular', 'plural'].flatMap((n) => CASES.map((c) => [`declension.feminine.${n}.${c}`, [`p-${n}-${c}`]])))
};
platus.cells['declension.feminine.singular.nominative'] = ['platì'];
platus.cells['declension.feminine.plural.genitive'] = ['plačių̃'];

describe('phrase cards', () => {
	test('a pronoun and an adjective give 12 cards, without the vocative the pronoun lacks', () => {
		const cards = phraseCards(gatve, [tas, naujas]);
		expect(cards).toHaveLength(12);
		expect(cards.some((card) => card.cell.endsWith('vocative'))).toBe(false);
		const genitive = cards.find((card) => card.cell === 'declension.plural.genitive')!;
		expect(genitive).toEqual({
			entry: 'noun/gatve',
			cell: 'declension.plural.genitive',
			baseForm: 'tà naujà gãtvė',
			label: 'plural genitive',
			forms: ['tų̃ naujų̃ gãtvių'],
			gender: 'feminine',
			parts: [
				{ entry: 'pronoun/tas', forms: ['tų̃'] },
				{ entry: 'adjective/naujas', forms: ['naujų̃'] },
				{ entry: 'noun/gatve', forms: ['gãtvių'] }
			]
		});
	});

	test('an adjective alone gives all 14 cards, the vocative among them', () => {
		const cards = phraseCards(gatve, [naujas]);
		expect(cards).toHaveLength(14);
		expect(cards.find((card) => card.cell === 'declension.singular.vocative')?.forms).toEqual(['naujà gãtve']);
	});

	test('every combination of two stressed forms is a form of the card', () => {
		const two: WordCells = { entry: 'adjective/x', cells: { 'declension.feminine.singular.nominative': ['à', 'á'], 'declension.feminine.plural.genitive': ['ų', 'ū'] } };
		const card = phraseCards(gatve, [two]).find((c) => c.cell === 'declension.plural.genitive')!;
		expect(card.forms).toEqual(['ų gãtvių', 'ū gãtvių']);
	});

	test('a noun with plural forms only takes the words’ nominative plural for its base form', () => {
		const plural: Noun = { entry: 'noun/x', baseForm: 'gãtvės', gender: 'feminine', cells: gatve.cells.filter((cell) => cell.cell.includes('plural')) };
		const cards = phraseCards(plural, [naujas]);
		expect(cards).toHaveLength(7);
		expect(cards[0].baseForm).toBe('n-plural-nominative gãtvės');
	});

	test('two adjectives give all 14 cards, their words in the order given', () => {
		const cards = phraseCards(gatve, [naujas, platus]);
		expect(cards).toHaveLength(14);
		const genitive = cards.find((card) => card.cell === 'declension.plural.genitive')!;
		expect(genitive.baseForm).toBe('naujà platì gãtvė');
		expect(genitive.forms).toEqual(['naujų̃ plačių̃ gãtvių']);
		expect(genitive.parts!.map((part) => part.entry)).toEqual(['adjective/naujas', 'adjective/platus', 'noun/gatve']);
		const reversed = phraseCards(gatve, [platus, naujas]).find((card) => card.cell === 'declension.plural.genitive')!;
		expect(reversed.forms).toEqual(['plačių̃ naujų̃ gãtvių']);
	});

	test('no word, or a word without a nominative, gives no card', () => {
		expect(phraseCards(gatve, [])).toEqual([]);
		expect(phraseCards(gatve, [{ entry: 'adjective/y', cells: {} }])).toEqual([]);
	});
});

describe('the word a reader types', () => {
	const entries = [
		{ f: 'naũjas', p: 'adjective', u: 'adjective/naujas.html', k: ['naujas'] },
		{ f: 'užim̃tas', p: 'participle', u: 'participle/uzimtas.html', k: ['užimtas', 'uzimtas'] },
		{ f: 'nãmas', p: 'noun', u: 'noun/namas.html', k: ['namas'] }
	];

	test.each([
		['naujas', 'adjective/naujas.html'],
		['Naũjas ', 'adjective/naujas.html'],
		['uzimtas', 'participle/uzimtas.html'],
		['užimtas', 'participle/uzimtas.html']
	])('%s names %s', (typed, page) => {
		expect(findWord(entries, typed)?.u).toBe(page);
	});

	test.each(['naujs', 'namas', ''])('%s names no adjective or participle', (typed) => {
		expect(findWord(entries, typed)).toBeUndefined();
	});
});

describe('a word typed twice', () => {
	test.each([
		[[], -1],
		[['adjective/naujas.html'], -1],
		[['adjective/naujas.html', 'adjective/platus.html', 'adjective/senas.html'], -1],
		[['adjective/naujas.html', 'adjective/naujas.html'], 1],
		[['adjective/naujas.html', 'adjective/platus.html', 'adjective/naujas.html'], 2],
		[['adjective/platus.html', 'adjective/naujas.html', 'adjective/naujas.html'], 2]
	])('%j repeats at %i', (addresses, index) => {
		expect(repeatedAt(addresses)).toBe(index);
	});
});
