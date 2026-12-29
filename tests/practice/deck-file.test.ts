import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

import { deckFileName, readDeckFile, writeDeckFile } from '../../app/decks/file';
import { answering, createDeck, type DeckEdit, deleteDeck, editDeck, erasingResults, limitingNew, recordingKept, removing, renameDeck, retiring, returning, setCurrent, settingNewPerDay } from '../../app/decks/store';
import type { Grade, StoredCard } from '../../shared/decks/cards';
import { type Deck, type Decks, parseDecks } from '../../shared/decks/store';
import { typedCard } from '../../shared/decks/word-form';

const EXAMPLES: { name: string; before: unknown; after: unknown }[] = JSON.parse(readFileSync(resolve(__dirname, '../../checks/practice/deck-examples.json'), 'utf8')).examples;
const SAVED = '2026-12-30';

const key = 'noun/gatve#declension.plural.genitive';
const gatviu: StoredCard = {
	...typedCard({ entry: 'noun/gatve', cell: 'declension.plural.genitive', baseForm: 'gãtvė', label: 'Linksniavimas: Kilmininkas, Daugiskaita', forms: ['gãtvių'] }),
	addedAt: '2026-12-01',
	results: [{ right: true, revealed: 0, self: 'good', answeredAt: '2026-12-02' }],
	schedule: { interval: 1, ease: 2.5, dueAt: '2026-12-03' }
};
const deck: Deck = { id: 'k3x9q2', name: 'Gatvė ir kt.', updatedAt: '2026-12-02', cards: [gatviu] };
const stateOf = (changed: Partial<Deck> = {}): Decks => ({ version: 2, current: 'k3x9q2', decks: [{ ...deck, ...changed }] });
const withCard = (changed: Record<string, unknown>) => stateOf({ cards: [{ ...gatviu, ...changed } as StoredCard] });

const readBack = (state: Decks) => readDeckFile(writeDeckFile(state, SAVED));

test('the file is named by the day', () => expect(deckFileName(SAVED)).toBe('kalades-2026-12-30.json'));

describe('decks written to a file and read back', () => {
	const states = EXAMPLES.flatMap(({ name, before, after }) => [
		{ name: `${name}, before`, value: before },
		{ name: `${name}, after`, value: after }
	])
		.map(({ name, value }) => ({ name, state: parseDecks(JSON.stringify(value)) }))
		.filter((example): example is { name: string; state: Decks } => typeof example.state !== 'string');

	test('there are examples to read', () => expect(states.length).toBeGreaterThan(20));
	test.each(states)('$name', ({ state }) => expect(readBack(state)).toEqual({ decks: state, savedAt: SAVED }));

	const now = new Date('2026-12-29T21:30:00Z');
	const graded = (grade: Grade): DeckEdit => answering(key, { right: grade !== 'again', revealed: 0.5, self: grade }, now);
	const edits: Record<string, DeckEdit> = {
		again: graded('again'),
		hard: graded('hard'),
		good: graded('good'),
		easy: graded('easy'),
		removed: removing(key, SAVED),
		retired: retiring(key, SAVED),
		returned: (d) => returning(key, SAVED)(retiring(key, SAVED)(d)),
		erased: erasingResults(key, SAVED),
		'kept session': recordingKept({ [key]: { right: true, revealed: 0, answeredAt: '2026-12-28' } }, now),
		limited: limitingNew(true),
		'no new cards': settingNewPerDay(0),
		'most new cards': settingNewPerDay(300)
	};
	test.each(Object.keys(edits))('after an edit: %s', (name) => {
		const state = editDeck(stateOf(), 'k3x9q2', edits[name]);
		expect(readBack(state)).toEqual({ decks: state, savedAt: SAVED });
	});
	test('after changes of the list', () => {
		const created = createDeck(stateOf(), 'Veiksmažodžiai', SAVED, 'b2');
		for (const state of [created, renameDeck(created, 'b2', 'Kita'), setCurrent(created, 'k3x9q2'), deleteDeck(created, 'k3x9q2')]) expect(readBack(state)).toEqual({ decks: state, savedAt: SAVED });
	});
	test('a card of an exercise the page does not know, as it is', () => {
		const state = withCard({ exercise: 'later', input: 'draw', params: { anything: [1] } });
		expect(readBack(state)).toEqual({ decks: state, savedAt: SAVED });
	});
});

describe('a file that cannot be loaded', () => {
	test.each(['', 'Žodis;Forma;Užuomina', '\u0000\u0001', '[]', 'null', '{}', '{"version":2}', '{"version":2,"decks":[{}]}'])('no decks: %j', (text) => expect(readDeckFile(text)).toBe('unreadable'));

	test('a newer version', () => expect(readDeckFile(JSON.stringify({ version: 3, savedAt: SAVED, decks: [] }))).toBe('newer'));

	const schedule = gatviu.schedule!;
	const step = { step: 'first', interval: 0, ease: 2.5, dueAt: '2026-12-03T10:00:00.000Z' };
	const result = gatviu.results[0];
	const bad: Record<string, Decks> = {
		'id for an address': stateOf({ id: 'a/b' }),
		'empty id': stateOf({ id: '' }),
		updatedAt: stateOf({ updatedAt: 'abc' }),
		'part of a new card': stateOf({ newPerDay: 1.5 }),
		'too many new cards': stateOf({ newPerDay: 301 }),
		addedAt: withCard({ addedAt: '2026-13-01' }),
		retiredAt: withCard({ retiredAt: '2026-02-30' }),
		answeredAt: withCard({ results: [{ ...result, answeredAt: 'abc' }] }),
		'more than all revealed': withCard({ results: [{ ...result, revealed: 2 }] }),
		dueAt: withCard({ schedule: { ...schedule, dueAt: 'abc' } }),
		'time without a step': withCard({ schedule: { ...schedule, dueAt: step.dueAt } }),
		'day in a step': withCard({ schedule: { ...step, dueAt: '2026-12-03' } }),
		'time that is none': withCard({ schedule: { ...step, dueAt: '2026-12-03T99:00:00.000Z' } }),
		'part of a day': withCard({ schedule: { ...schedule, interval: 1.5 } }),
		'negative interval': withCard({ schedule: { ...schedule, interval: -1 } }),
		'interval of centuries': withCard({ schedule: { ...schedule, interval: 36_501 } }),
		'low ease': withCard({ schedule: { ...schedule, ease: 1 } })
	};
	test.each(Object.keys(bad))('one bad value: %s', (name) => expect(readBack(bad[name])).toBe('unreadable'));
	test('the same decks without it', () => {
		expect(readBack(stateOf())).toEqual({ decks: stateOf(), savedAt: SAVED });
		expect(readBack(withCard({ schedule: step }))).not.toBe('unreadable');
	});
	test('a bad day of saving', () => expect(readDeckFile(writeDeckFile(stateOf(), 'abc'))).toBe('unreadable'));
	test('no day of saving is no reason to refuse', () => expect(readDeckFile(JSON.stringify(stateOf()))).toEqual({ decks: stateOf(), savedAt: undefined }));
});

test('a file of version 1 is read as version 2', () => {
	const { exercise: _exercise, input: _input, params, schedule: _schedule, ...rest } = gatviu;
	const first = { version: 1, savedAt: SAVED, current: 'k3x9q2', decks: [{ ...deck, cards: [{ ...rest, ...(params as object), results: [true] }] }] };
	const read = readDeckFile(JSON.stringify(first));
	expect(read).toEqual({ savedAt: SAVED, decks: withCard({ schedule: undefined, results: [{ right: true, revealed: 0 }] }) });
});
