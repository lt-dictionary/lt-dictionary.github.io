import { describe, expect, test } from 'vitest';

import { type Position, rangeBetween } from '../../shared/range-select';

const list = (n: number): Position[] => Array.from({ length: n }, () => ({ table: -1, row: 0, column: 0 }));

/** A table of `rows` rows and `columns` columns, rows first as in the page, starting at row 1 under the header. */
const table = (index: number, rows: number, columns: number): Position[] => {
	const out: Position[] = [];
	for (let row = 1; row <= rows; row++) for (let column = 1; column <= columns; column++) out.push({ table: index, row, column });
	return out;
};

describe('a range in a list', () => {
	test('forwards it covers both ends and every box between', () => {
		expect(rangeBetween(list(5), 1, 4)).toEqual([1, 2, 3, 4]);
	});

	test('backwards it covers the same boxes', () => {
		expect(rangeBetween(list(5), 4, 1)).toEqual([1, 2, 3, 4]);
	});

	test('from a box to itself it covers that box', () => {
		expect(rangeBetween(list(3), 2, 2)).toEqual([2]);
	});
});

describe('a range in a table of 7 rows and 2 columns, as the declension of gãtvė', () => {
	const cells = table(0, 7, 2);
	const at = (row: number, column: number) => (row - 1) * 2 + (column - 1);

	test('down one column it takes that column only', () => {
		expect(rangeBetween(cells, at(1, 1), at(7, 1))).toEqual([0, 2, 4, 6, 8, 10, 12]);
	});

	test('along one row it takes that row', () => {
		expect(rangeBetween(cells, at(3, 2), at(3, 1))).toEqual([at(3, 1), at(3, 2)]);
	});

	test('across two rows and two columns it takes the rectangle', () => {
		expect(rangeBetween(cells, at(2, 2), at(1, 1))).toEqual([0, 1, 2, 3]);
	});
});

describe('a range across tables', () => {
	test('it follows the page from the first box to the second', () => {
		const cells = [...table(0, 2, 2), ...table(1, 3, 1)];
		expect(rangeBetween(cells, 3, 5)).toEqual([3, 4, 5]);
	});
});
