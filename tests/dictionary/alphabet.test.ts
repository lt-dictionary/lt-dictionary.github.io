import { describe, expect, test } from 'vitest';

import { beginning, compareEntries, compareText, firstLetter } from '../../html/dictionary/alphabet';

const sorted = (words: string[]) => [...words].sort(compareText);

describe('Lithuanian alphabetical order', () => {
	test('č comes after c and before d', () => {
		expect(sorted(['dar', 'čia', 'cukrus'])).toEqual(['cukrus', 'čia', 'dar']);
	});

	test('y comes right after į, before j', () => {
		expect(sorted(['jis', 'yra', 'į', 'ir'])).toEqual(['ir', 'į', 'yra', 'jis']);
	});

	test('š is its own letter after s', () => {
		expect(sorted(['šalis', 'tas', 'saulė'])).toEqual(['saulė', 'šalis', 'tas']);
		expect(firstLetter('šalis')).toBe('š');
	});

	test('a shorter word comes before a longer one it starts', () => {
		expect(sorted(['kitas', 'kit'])).toEqual(['kit', 'kitas']);
	});
});

describe('grouping keys', () => {
	test('letter case of the plain text is ignored', () => {
		expect(firstLetter('Aiškus')).toBe('a');
		expect(beginning('Ryškinti')).toBe('ry');
	});

	test('a one-letter word is its own beginning', () => {
		expect(beginning('į')).toBe('į');
	});
});

describe('entries with the same text', () => {
	test('kìtas (adjective) comes before kitas (pronoun)', () => {
		const entries = [
			{ key: 'pronoun/kitas', plain: 'kitas', baseForm: 'kitas' },
			{ key: 'adjective/kitas', plain: 'kitas', baseForm: 'kìtas' }
		];
		expect(entries.sort(compareEntries).map((e) => e.key)).toEqual(['adjective/kitas', 'pronoun/kitas']);
	});
});
