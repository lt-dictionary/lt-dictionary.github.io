import { describe, expect, test } from 'vitest';

import { cardsInWay, keyInWay, WAYS } from '../../shared/decks/ways';
import type { WordFormParams } from '../../shared/decks/word-form';

const form = (cell: string, ...forms: [string, ...string[]]): WordFormParams => ({ entry: 'pronoun/as', cell: `declension.singular.${cell}`, baseForm: 'aš', label: 'Linksniavimas', forms });
const AS = form('nominative', 'aš');
const MANIMI = form('instrumental', 'manimì');
const first = () => 0;

describe('the ways of answering a new card', () => {
	test('each has a key of its own, that of the card it makes', () => {
		const key = 'pronoun/as#declension.singular.instrumental';
		expect(WAYS.map((way) => keyInWay(way, MANIMI))).toEqual([key, `${key}~word-form~enter-letters`, `${key}~word-form~select-option`, `${key}~stress~select-syllable`]);
		for (const way of WAYS) expect(cardsInWay(way, [MANIMI], [AS, MANIMI], first).map((card) => card.key)).toEqual([keyInWay(way, MANIMI)]);
	});

	test('a choice card takes its wrong options from every form of the word, not only the picked ones', () => {
		expect(cardsInWay('choosing', [MANIMI], [AS, MANIMI], first)[0].params).toEqual({ ...MANIMI, wrong: ['aš'] });
	});

	test('a form without a wrong option is left out', () => {
		expect(cardsInWay('choosing', [MANIMI], [MANIMI, form('locative', 'mánimi')], first)).toEqual([]);
	});

	test('a form of one syllable has no stress card, and the other picked forms keep theirs', () => {
		expect(cardsInWay('markingStress', [AS, MANIMI], [AS, MANIMI], first)).toHaveLength(1);
		expect(cardsInWay('markingStress', [AS], [AS, MANIMI], first)).toEqual([]);
	});
});
