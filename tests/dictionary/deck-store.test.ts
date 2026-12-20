import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

import { cards } from '../../html/dictionary/deck/labels';
import { addCards, type Decks, parseDecks } from '../../html/dictionary/deck/store';

// The practice app owns the stored format and its examples; this copy reproduces the read and add
// examples. The public website repository has no practice app beside it and skips them.
const EXAMPLES_FILE = resolve(__dirname, '../../checks/practice/deck-examples.json');

type Example = { name: string; before: unknown; action: Record<string, any>; after: unknown; result?: { added: number; full: boolean } };

const examples: Example[] = existsSync(EXAMPLES_FILE)
	? (JSON.parse(readFileSync(EXAMPLES_FILE, 'utf8')).examples as Example[]).filter((e) => e.action.type === 'read' || e.action.type === 'add')
	: [];

function stateOf(before: unknown): Decks {
	const parsed = parseDecks(before === null ? null : JSON.stringify(before));
	if (typeof parsed === 'string') throw new Error(`the example's state reads as ${parsed}`);
	return parsed;
}

describe.skipIf(!examples.length)('the stored deck examples of the practice app', () => {
	test('include the read and add examples', () => {
		expect(examples.length).toBeGreaterThanOrEqual(7);
	});

	test.each(examples.map((example) => [example.name, example] as const))('%s', (_, example) => {
		if (example.action.type === 'read') {
			expect(parseDecks(JSON.stringify(example.before))).toEqual(example.after);
			return;
		}
		const { action } = example;
		const { state, added, full } = addCards(stateOf(example.before), action.forms, action.today, () => action.id);
		expect(state).toEqual(example.after === 'unchanged' ? stateOf(example.before) : example.after);
		expect({ added, full }).toEqual(example.result);
	});
});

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
