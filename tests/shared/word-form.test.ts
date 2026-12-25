import { describe, expect, test } from 'vitest';

import { asTypedCard, choiceCard, choiceKey, hasStressCard, lettersCard, lettersKey, readChooseForm, readSingleForm, readStressForm, readWordForm, stressCard, stressKey, typedCard, type WordFormParams, wrongForms } from '../../shared/decks/word-form';

const FORM: WordFormParams = { entry: 'noun/gatve', cell: 'declension.plural.genitive', baseForm: 'gãtvė', label: 'Linksniavimas: Kilmininkas, Daugiskaita', forms: ['gãtvių'], gender: 'feminine' };
const PHRASE: WordFormParams = {
	...FORM,
	baseForm: 'tà gãtvė',
	forms: ['tų̃ gãtvių'],
	parts: [
		{ entry: 'pronoun/tas', forms: ['tų̃'] },
		{ entry: 'noun/gatve', forms: ['gãtvių'] }
	]
};

describe('the parameters of a stored form card', () => {
	test('read back as they are, and without fields this version does not know', () => {
		expect(readWordForm(PHRASE)).toEqual(PHRASE);
		expect(readWordForm({ ...FORM, later: 1 })).toEqual(FORM);
		expect(readChooseForm({ ...FORM, wrong: ['gãtvės'] })).toEqual({ ...FORM, wrong: ['gãtvės'] });
	});

	test.each<[string, unknown]>([
		['nothing', null],
		...(['entry', 'cell', 'baseForm', 'label', 'forms'] as const).flatMap((field): [string, unknown][] => [
			[`no ${field}`, { ...FORM, [field]: undefined }],
			[`a number as ${field}`, { ...FORM, [field]: 1 }]
		]),
		['no form at all', { ...FORM, forms: [] }],
		['a form that is not a text', { ...FORM, forms: ['gãtvių', 1] }],
		['another gender', { ...FORM, gender: 'neuter' }],
		['parts that are no words', { ...FORM, parts: [{ entry: 'pronoun/tas' }] }]
	])('%s: not a form', (_, stored) => {
		expect(readWordForm(stored)).toBeNull();
		expect(readChooseForm(stored && { ...(stored as object), wrong: ['gãtvės'] })).toBeNull();
	});

	test.each([[undefined], [[]], [[1]], ['gãtvės']])('wrong options %o: no choice card', (wrong) => {
		expect(readChooseForm({ ...FORM, wrong })).toBeNull();
	});

	test('a phrase is not read as a choice card or a card in boxes', () => {
		expect(readSingleForm(FORM)).toEqual(FORM);
		expect(readSingleForm(PHRASE)).toBeNull();
		expect(readChooseForm({ ...PHRASE, wrong: ['gãtvės'] })).toBeNull();
	});
});

test('the stress of one word of two syllables or more can be asked, by its first form', () => {
	expect(hasStressCard(FORM)).toBe(true);
	expect(readStressForm(FORM)).toEqual(FORM);
	for (const params of [PHRASE, { ...FORM, forms: ['eĩk', 'eĩki'] as const }, { ...FORM, forms: ['gatvių'] as const }]) {
		expect(hasStressCard(params)).toBe(false);
		expect(readStressForm(params)).toBeNull();
	}
});

describe('the key of a form card', () => {
	test('names the entry and the cell when typed, a phrase also its other words', () => {
		expect(typedCard(FORM).key).toBe('noun/gatve#declension.plural.genitive');
		expect(typedCard(PHRASE).key).toBe('noun/gatve#declension.plural.genitive+pronoun/tas');
	});

	test('ends with the exercise and the way of answering when in boxes or chosen from options', () => {
		expect(lettersCard(FORM).key).toBe('noun/gatve#declension.plural.genitive~word-form~enter-letters');
		expect(lettersKey(FORM)).toBe(lettersCard(FORM).key);
		expect(choiceCard(FORM, ['gãtvės']).key).toBe('noun/gatve#declension.plural.genitive~word-form~select-option');
		expect(choiceKey(FORM)).toBe(choiceCard(FORM, ['gãtvės']).key);
		expect(stressCard(FORM).key).toBe('noun/gatve#declension.plural.genitive~stress~select-syllable');
		expect(stressKey(FORM)).toBe(stressCard(FORM).key);
	});
});

test('only a typed form card has words to change', () => {
	const stored = { addedAt: '2026-12-01', results: [] };
	const typed = { ...typedCard(FORM), ...stored };
	expect(asTypedCard(typed)).toBe(typed);
	expect(asTypedCard({ ...lettersCard(FORM), ...stored })).toBeNull();
	expect(asTypedCard({ ...choiceCard(FORM, ['gãtvės']), ...stored })).toBeNull();
	expect(asTypedCard({ ...typed, exercise: 'stress' })).toBeNull();
});

describe('the wrong options of a form', () => {
	const CASES = ['nominative', 'genitive', 'dative', 'accusative', 'instrumental', 'locative', 'vocative'];
	const cellsOf = (number: string, forms: string[]) => forms.map((form, i) => ({ cell: `declension.${number}.${CASES[i]}`, forms: [form] }));
	const GATVE = [...cellsOf('singular', ['gãtvė', 'gãtvės', 'gãtvei', 'gãtvę', 'gatvè', 'gãtvėje', 'gãtve']), ...cellsOf('plural', ['gãtvės', 'gãtvių', 'gãtvėms', 'gatvès', 'gãtvėmis', 'gãtvėse', 'gãtvės'])];
	const PERSONS = ['firstSingular', 'secondSingular', 'thirdSingular', 'firstPlural', 'secondPlural', 'thirdPlural'];
	const tense = (name: string, forms: string[][]) => forms.map((variants, i) => ({ cell: `conjugation.${name}.${PERSONS[i]}`, forms: variants }));
	const VAZIUOTI = [
		...tense('present', [['važiúoju'], ['važiúoji'], ['važiúoja'], ['važiúojame', 'važiúojam'], ['važiúojate', 'važiúojat'], ['važiúoja']]),
		...tense('past', [['važiavaũ'], ['važiavaĩ'], ['važiãvo'], ['važiãvome', 'važiãvom'], ['važiãvote', 'važiãvot'], ['važiãvo']]),
		...tense('future', [['važiúosiu'], ['važiúosi'], ['važiuõs'], ['važiúosime', 'važiúosim'], ['važiúosite', 'važiúosit'], ['važiuõs']]),
		{ cell: 'imperative.imperative.firstPlural', forms: ['važiúokime', 'važiúokim'] }
	];
	const plain = (form: string) => form.normalize('NFD').replace(/[\u0300\u0301\u0303]/g, '').normalize('NFC');
	/** Many draws, so that a rule that holds only for some orders fails. */
	const draws = (cells: typeof GATVE, cell: string) => {
		let seed = 1;
		const random = (below: number) => (seed = (seed * 48271) % 2147483647) % below;
		return Array.from({ length: 200 }, () => wrongForms(cells, cell, random));
	};

	test('of the genitive plural gãtvių are 3 forms of the nearest cells', () => {
		const near = ['gãtvės', 'gãtvėms', 'gatvès', 'gãtvėmis', 'gãtvėse'];
		for (const wrong of draws(GATVE, 'declension.plural.genitive')) {
			expect(wrong).toHaveLength(3);
			expect(new Set(wrong.map(plain)).size).toBe(3);
			for (const form of wrong) expect(near).toContain(form);
		}
	});

	test('of the genitive singular gãtvės are never spelled as it is', () => {
		for (const wrong of draws(GATVE, 'declension.singular.genitive')) for (const form of wrong) expect(plain(form)).not.toBe('gatvės');
	});

	test('of the past važiavaũ are other persons of the past or the first person of other tenses', () => {
		const near = ['važiavaĩ', 'važiãvo', 'važiãvome', 'važiãvote', 'važiúoju', 'važiúosiu'];
		for (const wrong of draws(VAZIUOTI, 'conjugation.past.firstSingular')) for (const form of wrong) expect(near).toContain(form);
	});

	test('of a cell with two forms are neither of them', () => {
		for (const wrong of draws(VAZIUOTI, 'conjugation.future.firstPlural')) {
			expect(wrong).toHaveLength(3);
			expect(wrong).not.toContain('važiúosime');
			expect(wrong).not.toContain('važiúosim');
		}
	});

	test('are fewer than 3 when the entry has fewer spellings, and none when it has one', () => {
		expect(wrongForms(cellsOf('singular', ['kèpalas', 'kẽpalas', 'kèpalo']), 'declension.singular.nominative', () => 0)).toEqual(['kèpalo']);
		expect(wrongForms(cellsOf('singular', ['taksì', 'tàksi', 'Taksi']), 'declension.singular.nominative', () => 0)).toEqual([]);
	});
});
