import { describe, expect, test } from 'vitest';

import { hintOf } from '../../app/exercises/support/hints';
import { AS_STORED, chosenWords, FIRST_WORDS, firstWords, type NonEmpty, promptText, RANDOM, type Segment, type ShowContext } from '../../app/practice/task';
import type { WordFormParams } from '../../shared/decks/word-form';
import { withoutStress } from '../../shared/spelling';

const card = (entry: string, cell: string, extra: Partial<WordFormParams> = {}): WordFormParams => ({ entry, cell, baseForm: '', label: 'Etiketė', forms: ['forma'], ...extra });
const first = (_: string, options: NonEmpty<string>) => options[0];
/** The hint as the Anki export writes it, or with the words of a session. */
const hintText = (form: WordFormParams, context: ShowContext = FIRST_WORDS) => promptText({ subject: form.baseForm, segments: hintOf(form, context), label: form.label });
const markOf = (form: WordFormParams) => hintOf(form, FIRST_WORDS).filter((segment): segment is Extract<Segment, { kind: 'mark' }> => segment.kind === 'mark')[0];
const wordOf = (form: WordFormParams) => hintOf(form, FIRST_WORDS).filter((segment) => segment.kind === 'word')[0];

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
		expect(markOf(card('noun/gatve', cell, gender ? { gender } : {})).detail).toBe(numeral);
	});

	test('an agreeing form takes the gender of its cell', () => {
		expect(markOf(card('adjective/naujas', 'declension.masculine.singular.nominative')).detail).toBe('víenas');
	});
});

describe('cells without a hint keep their label', () => {
	test.each([
		['adjective/naujas', 'pronominal.feminine.singular.genitive'],
		['adjective/naujas', 'superlative.feminine.singular.genitive'],
		['pronoun/as', 'declension.singular.genitive'],
		['verb/vaziuoti', 'participle.present.active']
	])('%s %s', (entry, cell) => {
		expect(hintOf(card(entry, cell), FIRST_WORDS)).toEqual([]);
		expect(hintText(card(entry, cell))).toBe('Etiketė');
	});
});

describe('the hint of a phrase card', () => {
	test('is the hint of its noun cell', () => {
		const phrase = card('noun/gatve', 'declension.plural.genitive', {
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
	const gatve = (grammaticalCase: string) => card('noun/gatve', `declension.singular.${grammaticalCase}`);
	const vaziuoti = (tense: string) => card('verb/vaziuoti', `conjugation.${tense}.firstSingular`);
	test.each([
		['tenses.present', vaziuoti('present'), ['dabar', 'šiandien', 'kasdien', 'šiuo metu']],
		['tenses.past', vaziuoti('past'), ['vakar', 'užvakar', 'neseniai', 'praėjusią savaitę']],
		['tenses.pastFrequent', vaziuoti('pastFrequent'), ['anksčiau dažnai', 'vaikystėje dažnai', 'seniau kasdien']],
		['tenses.future', vaziuoti('future'), ['rytoj', 'poryt', 'kitą savaitę', 'netrukus']],
		['tenses.conditional', vaziuoti('conditional'), ['mielai', 'galbūt', 'su malonumu']],
		['cases.nominative', gatve('nominative'), ['čia yra', 'štai', 'tai']],
		['cases.genitive', gatve('genitive'), ['be', 'nėra', 'prie', 'iki']],
		['cases.dative', gatve('dative'), ['dovana', 'dėkoju', 'padedu']],
		['cases.accusative', gatve('accusative'), ['į', 'matau', 'per']],
		['cases.instrumental', gatve('instrumental'), ['su', 'kartu su', 'didžiuojuosi']],
		['cases.locative', gatve('locative'), ['esu', 'gyvenu', 'dirbu']],
		['vocative', gatve('vocative'), ['labas', 'ačiū', 'atsiprašau']]
	])('%s holds its words in order, the first shown before any choice', (set, form, words) => {
		expect(wordOf(form)).toEqual({ kind: 'word', set, word: words[0], options: words, atRandom: false });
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
		expect(hintText(shown, chosenWords(words, first))).toBe(text);
	});

	test('of one case leaves another case at its first word', () => {
		expect(hintText(gatve('declension.singular.instrumental'), chosenWords({ 'cases.genitive': 'nėra' }, first))).toBe('su ___ [1]');
	});

	test('that is not in its set reads as no choice', () => {
		expect(hintText(gatve('declension.plural.genitive'), chosenWords({ 'cases.genitive': 'be jokių' }, first))).toBe('be ___ [2-9]');
	});

	test('is the only part of the hint that is a set: the pronoun stays text', () => {
		expect(hintOf(card('verb/vaziuoti', 'conjugation.past.firstSingular'), FIRST_WORDS).map((segment) => segment.kind)).toEqual(['text', 'word', 'text', 'blank']);
	});

	test('an imperative has no word to choose', () => {
		expect(wordOf(card('verb/vaziuoti', 'imperative.imperative.secondSingular'))).toBeUndefined();
	});
});

describe('the question of the case', () => {
	const asked = firstWords({ ...AS_STORED, questions: true });
	test.each([
		[card('noun/gatve', 'declension.plural.genitive'), 'be (ko?) ___ [2-9]'],
		[card('noun/gatve', 'declension.singular.nominative'), 'čia yra (kas?) ___ [1]'],
		[card('noun/gatve', 'declension.singular.dative'), 'dovana (kam?) ___ [1]'],
		[card('noun/gatve', 'declension.singular.accusative'), 'į (ką?) ___ [1]'],
		[card('noun/gatve', 'declension.singular.locative'), 'esu (kur?) ___ [1]'],
		[card('adjective/naujas', 'comparative.feminine.singular.instrumental'), 'su (kuo?) dar ___ gatvè [1]'],
		[card('noun/gatve', 'declension.singular.vocative'), 'labas, ___! [1]'],
		[card('verb/vaziuoti', 'conjugation.past.firstSingular'), 'aš vakar ___'],
		[card('adjective/naujas', 'superlative.feminine.singular.genitive'), 'Etiketė']
	])('%#: %s', (form, text) => {
		expect(hintText(form, asked)).toBe(text);
	});

	test('follows the word chosen', () => {
		expect(hintText(card('noun/gatve', 'declension.plural.genitive'), chosenWords({ 'cases.genitive': 'nėra' }, first, { ...AS_STORED, questions: true }))).toBe('nėra (ko?) ___ [2-9]');
	});
});

describe('daug, a word for plural forms only', () => {
	const PLURAL = card('noun/gatve', 'declension.plural.genitive');
	const SINGULAR = card('noun/gatve', 'declension.singular.genitive');
	const optionsOf = (form: WordFormParams) => (wordOf(form) as Extract<Segment, { kind: 'word' }>).options;

	test('is offered last on a genitive plural, and not on a singular or another plural case', () => {
		expect(optionsOf(PLURAL)).toEqual(['be', 'nėra', 'prie', 'iki', 'daug']);
		expect(optionsOf(card('adjective/naujas', 'declension.feminine.plural.genitive'))).toContain('daug');
		expect(optionsOf(SINGULAR)).toEqual(['be', 'nėra', 'prie', 'iki']);
		expect(optionsOf(card('noun/gatve', 'declension.plural.dative'))).toEqual(['dovana', 'dėkoju', 'padedu']);
	});

	test('chosen, it is shown on plural cards, and a singular card between them shows the first word', () => {
		const chosen = chosenWords({ 'cases.genitive': 'daug' }, first);
		expect([PLURAL, SINGULAR, PLURAL].map((form) => hintText(form, chosen))).toEqual(['daug ___ [2-9]', 'be ___ [1]', 'daug ___ [2-9]']);
	});
});

describe('a hint without stress marks', () => {
	const plain = firstWords({ ...AS_STORED, spell: withoutStress });

	test('has none in the noun after the blank and in the numeral', () => {
		const form = card('adjective/naujas', 'comparative.feminine.singular.instrumental');
		expect(hintText(form, plain)).toBe('su dar ___ gatve [1]');
		expect(hintOf(form, plain).filter((segment) => segment.kind === 'mark')).toEqual([{ kind: 'mark', text: '[1]', detail: 'viena' }]);
	});
});

describe('a word at random', () => {
	const genitive = card('noun/gatve', 'declension.plural.genitive', { gender: 'feminine' });

	const last = (_: string, options: NonEmpty<string>) => options[options.length - 1];

	test('is drawn from the card’s set, and the segment says so', () => {
		const context = chosenWords({ 'cases.genitive': RANDOM }, last);
		expect(hintText(card('noun/gatve', 'declension.singular.genitive', { gender: 'feminine' }), context)).toBe('iki ___ [1]');
		expect(hintText(genitive, context)).toBe('daug ___ [2-9]');
		expect(hintOf(genitive, context)[0]).toMatchObject({ word: 'daug', atRandom: true });
	});

	test('leaves the other sets as they were chosen', () => {
		const context = chosenWords({ 'cases.genitive': RANDOM, 'tenses.past': 'neseniai' }, last);
		expect(hintText(card('verb/vaziuoti', 'conjugation.past.firstSingular'), context)).toBe('aš neseniai ___');
	});
});
