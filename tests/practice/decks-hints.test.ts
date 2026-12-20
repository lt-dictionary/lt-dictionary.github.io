import { describe, expect, test } from 'vitest';

import { drawWords, hintOf, hintText, RANDOM, setOf, wordsOf } from '../../app/decks/hints';
import type { Card } from '../../app/decks/store';

const card = (entry: string, cell: string, extra: Partial<Card> = {}): Card => ({
	key: `${entry}#${cell}`,
	entry,
	cell,
	baseForm: '',
	label: 'Etiketė',
	forms: [],
	addedAt: '2026-12-09',
	results: [],
	...extra
});

describe('the hint of a verb form', () => {
	test.each([
		['conjugation.present.firstSingular', 'aš dabar ___'],
		['conjugation.past.firstSingular', 'aš vakar ___'],
		['conjugation.pastFrequent.firstSingular', 'aš anksčiau dažnai ___'],
		['conjugation.future.thirdPlural', 'jie / jos rytoj ___'],
		['conjugation.conditional.firstSingular', 'aš mielai ___'],
		['conjugation.present.secondSingular', 'tu dabar ___'],
		['conjugation.present.thirdSingular', 'jis / ji dabar ___'],
		['conjugation.present.firstPlural', 'mes dabar ___'],
		['conjugation.present.secondPlural', 'jūs dabar ___'],
		['imperative.imperative.secondSingular', 'tu, prašau, ___!'],
		['imperative.imperative.firstPlural', 'mes, prašau, ___!'],
		['imperative.imperative.secondPlural', 'jūs, prašau, ___!']
	])('važiúoti %s: %s', (cell, text) => {
		expect(hintText(card('verb/vaziuoti', cell))).toBe(text);
	});
});

describe('the hint of a noun form', () => {
	test.each([
		['declension.plural.genitive', 'be ___ [2-9]'],
		['declension.singular.instrumental', 'su ___ [1]'],
		['declension.singular.vocative', 'labas, ___! [1]'],
		['declension.singular.nominative', 'čia yra ___ [1]'],
		['declension.singular.dative', 'dovana ___ [1]'],
		['declension.plural.accusative', 'į ___ [2-9]'],
		['declension.plural.locative', 'esu ___ [2-9]']
	])('gãtvė %s: %s', (cell, text) => {
		expect(hintText(card('noun/gatve', cell, { gender: 'feminine' }))).toBe(text);
	});
});

describe('the hint of an agreeing form', () => {
	test('a feminine adjective is followed by a form of gãtvė', () => {
		expect(hintText(card('adjective/naujas', 'declension.feminine.singular.genitive'))).toBe('be ___ gãtvės [1]');
	});

	test('a masculine pronoun is followed by a form of nãmas', () => {
		expect(hintText(card('pronoun/tas', 'declension.masculine.plural.genitive'))).toBe('be ___ namų̃ [2-9]');
	});

	test('a comparative has dar before the blank', () => {
		expect(hintText(card('adjective/naujas', 'comparative.feminine.singular.instrumental'))).toBe('su dar ___ gatvè [1]');
	});

	test('a participle agrees as an adjective does', () => {
		expect(hintText(card('participle/uzimtas', 'declension.masculine.singular.locative'))).toBe('esu ___ namè [1]');
	});

	test('a vocative keeps the noun inside the call', () => {
		expect(hintText(card('adjective/naujas', 'declension.feminine.singular.vocative'))).toBe('labas, ___ gãtve! [1]');
	});
});

describe('the numeral of the number mark', () => {
	test.each([
		['declension.plural.genitive', 'feminine', 'dviejų̃–devynių̃'],
		['declension.singular.instrumental', 'feminine', 'vienà'],
		['declension.singular.genitive', undefined, 'víeno / vienõs'],
		['declension.singular.accusative', undefined, 'víeną'],
		['declension.plural.dative', 'masculine', 'dvíem–devyníems']
	] as const)('%s, gender %s: %s', (cell, gender, numeral) => {
		const hint = hintOf(card('noun/gatve', cell, gender ? { gender } : {}));
		expect('numeral' in hint && hint.numeral).toBe(numeral);
	});

	test('an agreeing form takes the gender of its cell', () => {
		const hint = hintOf(card('adjective/naujas', 'declension.masculine.singular.nominative'));
		expect('numeral' in hint && hint.numeral).toBe('víenas');
	});
});

describe('cells without a hint keep their label', () => {
	test.each([
		['adjective/naujas', 'pronominal.feminine.singular.genitive'],
		['adjective/naujas', 'superlative.feminine.singular.genitive'],
		['pronoun/as', 'declension.singular.genitive'],
		['verb/vaziuoti', 'participle.present.active']
	])('%s %s', (entry, cell) => {
		expect(hintOf(card(entry, cell))).toEqual({ label: 'Etiketė' });
		expect(hintText(card(entry, cell))).toBe('Etiketė');
	});
});

describe('the hint of a phrase card', () => {
	test('is the hint of its noun cell', () => {
		const phrase = card('noun/gatve', 'declension.plural.genitive', {
			key: 'noun/gatve#declension.plural.genitive+pronoun/tas+adjective/naujas',
			baseForm: 'tà naujà gãtvė',
			gender: 'feminine',
			parts: [
				{ entry: 'pronoun/tas', forms: ['tų̃'] },
				{ entry: 'adjective/naujas', forms: ['naujų̃'] },
				{ entry: 'noun/gatve', forms: ['gãtvių'] }
			]
		});
		expect(hintText(phrase)).toBe('be ___ [2-9]');
	});
});

describe('the word sets', () => {
	test.each([
		['tenses.present', ['dabar', 'šiandien', 'kasdien', 'šiuo metu']],
		['tenses.past', ['vakar', 'užvakar', 'neseniai', 'praėjusią savaitę']],
		['tenses.pastFrequent', ['anksčiau dažnai', 'vaikystėje dažnai', 'seniau kasdien']],
		['tenses.future', ['rytoj', 'poryt', 'kitą savaitę', 'netrukus']],
		['tenses.conditional', ['mielai', 'galbūt', 'su malonumu']],
		['cases.nominative', ['čia yra', 'štai', 'tai']],
		['cases.genitive', ['be', 'nėra', 'prie', 'iki']],
		['cases.dative', ['dovana', 'dėkoju', 'padedu']],
		['cases.accusative', ['į', 'matau', 'per']],
		['cases.instrumental', ['su', 'kartu su', 'didžiuojuosi']],
		['cases.locative', ['esu', 'gyvenu', 'dirbu']],
		['vocative', ['labas', 'ačiū', 'atsiprašau']]
	])('%s holds its words in order, the first shown before any choice', (set, words) => {
		expect(wordsOf(set)).toEqual(words);
	});
});

describe('a chosen word', () => {
	const gatve = (cell: string) => card('noun/gatve', cell, { gender: 'feminine' });

	test.each([
		[card('verb/vaziuoti', 'conjugation.past.firstSingular'), { 'tenses.past': 'neseniai' }, 'aš neseniai ___'],
		[card('verb/vaziuoti', 'conjugation.future.firstPlural'), { 'tenses.future': 'kitą savaitę' }, 'mes kitą savaitę ___'],
		[gatve('declension.plural.genitive'), { 'cases.genitive': 'nėra' }, 'nėra ___ [2-9]'],
		[gatve('declension.singular.locative'), { 'cases.locative': 'gyvenu' }, 'gyvenu ___ [1]'],
		[gatve('declension.singular.vocative'), { vocative: 'ačiū' }, 'ačiū, ___! [1]'],
		[card('adjective/naujas', 'comparative.feminine.singular.instrumental'), { 'cases.instrumental': 'kartu su' }, 'kartu su dar ___ gatvè [1]']
	])('%#: replaces the first word of its set', (shown, words, text) => {
		expect(hintText(shown, words)).toBe(text);
	});

	test('of one case leaves another case at its first word', () => {
		expect(hintText(gatve('declension.singular.instrumental'), { 'cases.genitive': 'nėra' })).toBe('su ___ [1]');
	});

	test('that is not in its set reads as no choice', () => {
		expect(hintText(gatve('declension.plural.genitive'), { 'cases.genitive': 'daug' })).toBe('be ___ [2-9]');
	});

	test('is the only part of the hint that is a set: the pronoun stays text', () => {
		const hint = hintOf(card('verb/vaziuoti', 'conjugation.past.firstSingular'));
		expect('segments' in hint && hint.segments).toEqual([{ text: 'aš ' }, { set: 'tenses.past', word: 'vakar' }, { text: ' ' }, { blank: true }]);
	});

	test('an imperative has no word to choose', () => {
		expect(setOf(card('verb/vaziuoti', 'imperative.imperative.secondSingular'))).toBeUndefined();
	});
});

describe('a word at random', () => {
	const genitive = card('noun/gatve', 'declension.plural.genitive', { gender: 'feminine' });

	test('draws a word of the card’s set', () => {
		const words = drawWords(genitive, { 'cases.genitive': RANDOM }, (below) => below - 1);
		expect(hintText(genitive, words)).toBe('iki ___ [2-9]');
	});

	test('leaves the other sets as they were chosen', () => {
		const words = { 'cases.genitive': RANDOM, 'tenses.past': 'neseniai' };
		expect(drawWords(genitive, words, () => 0)).toEqual({ 'cases.genitive': 'be', 'tenses.past': 'neseniai' });
	});

	test('draws nothing for a card of a set chosen otherwise', () => {
		const words = { 'cases.genitive': 'nėra' };
		expect(drawWords(genitive, words, () => 0)).toBe(words);
	});
});
