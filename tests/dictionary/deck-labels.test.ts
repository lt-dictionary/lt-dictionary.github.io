import { describe, expect, test } from 'vitest';

import { cards } from '../../html/dictionary/deck/labels';

describe('Lithuanian counts of cards', () => {
	test.each([
		[1, '1 kortelė'],
		[2, '2 kortelės'],
		[9, '9 kortelės'],
		[10, '10 kortelių'],
		[11, '11 kortelių'],
		[14, '14 kortelių'],
		[21, '21 kortelė'],
		[22, '22 kortelės'],
		[111, '111 kortelių'],
		[300, '300 kortelių']
	])('%i', (count, text) => {
		expect(cards(count)).toBe(text);
	});
});
