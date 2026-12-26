import { describe, expect, test } from 'vitest';

import { readCells } from '../../app/decks/words';

/** An entry page as `readCells` reads it: a section with `mark`, and cells that hold both spellings. */
function entryPage(mark: string, cells: [string, string, string][]): Document {
	const tds = cells.map(([cell, stressed, plain]) => ({ dataset: { cell }, textContent: `${stressed} ${plain}`, querySelector: () => ({ textContent: stressed }) }));
	return { querySelector: (selector: string) => (selector === `section[${mark}]` ? { querySelectorAll: () => tds } : null) } as unknown as Document;
}

const CELLS: [string, string, string][] = [
	['declension.plural.accusative', 'gatvès', 'gatves'],
	['imperative.imperative.secondSingular', 'važiúok, važiúoki', 'važiuok, važiuoki']
];

describe('the forms the deck page reads from an entry page', () => {
	test('are the stressed ones, each form of a cell on its own', () => {
		expect(readCells(entryPage('data-word', CELLS))).toEqual({
			'declension.plural.accusative': ['gatvès'],
			'imperative.imperative.secondSingular': ['važiúok', 'važiúoki']
		});
	});

	// A tab left open during a deployment runs the script of before, which looks for data-entry: it must
	// find nothing rather than put both spellings on a card as one form.
	test('are not taken from a section with the former mark', () => {
		expect(() => readCells(entryPage('data-entry', CELLS))).toThrow();
	});
});
