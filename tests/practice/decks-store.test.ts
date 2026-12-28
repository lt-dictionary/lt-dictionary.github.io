import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

import { createDeck, deckDroppedByNew, deckProgress, deckStorage, deleteDeck, deleteEmptyDeck, editDeck, erasingResults, isStudied, markOf, recordResults, removeCard, renameDeck, retiring, returning, setCurrent } from '../../app/decks/store';
import type { AnswerResult, NewCard } from '../../shared/decks/cards';
import { addCards, addCardsTo, type Decks, emptyDecks, parseDecks, STORAGE_KEY } from '../../shared/decks/store';
import { type ChooseFormParams, choiceCard, lettersCard, stressCard, typedCard, type WordFormParams } from '../../shared/decks/word-form';

type Example = { name: string; before: unknown; action: Record<string, any>; after: unknown; result?: { added: number; full: boolean }; dropped?: string };

const EXAMPLES: Example[] = JSON.parse(readFileSync(resolve(__dirname, '../../checks/practice/deck-examples.json'), 'utf8')).examples;

function stateOf(before: unknown): Decks {
	const parsed = parseDecks(before === null ? null : JSON.stringify(before));
	if (typeof parsed === 'string') throw new Error(`the example's state reads as ${parsed}`);
	return parsed;
}

type Choice = { form: WordFormParams; wrong: ChooseFormParams['wrong'] };
const cardsOf = ({ forms = [], boxes = [], choices = [], stresses = [] }: { forms?: WordFormParams[]; boxes?: WordFormParams[]; choices?: Choice[]; stresses?: WordFormParams[] }): NewCard[] => [...forms.map(typedCard), ...boxes.map(lettersCard), ...choices.map(({ form, wrong }) => choiceCard(form, wrong)), ...stresses.map(stressCard)];

function run(example: Example): { after: unknown; result?: { added: number; full: boolean } } {
	const { action } = example;
	if (action.type === 'read') {
		const parsed = parseDecks(JSON.stringify(example.before));
		return { after: parsed };
	}
	const state = stateOf(example.before);
	switch (action.type) {
		case 'add': {
			const { state: next, added, full } = addCards(state, cardsOf(action), action.today, () => action.id);
			return { after: next, result: { added, full } };
		}
		case 'create':
			return { after: createDeck(state, action.name, action.today, action.id) };
		case 'rename':
			return { after: renameDeck(state, action.deck, action.name) };
		case 'delete':
			return { after: deleteDeck(state, action.deck) };
		case 'setCurrent':
			return { after: setCurrent(state, action.deck) };
		case 'removeCard':
			return { after: removeCard(state, action.deck, action.key, action.today) };
		case 'retire':
			return { after: editDeck(state, action.deck, retiring(action.key, action.today)) };
		case 'return':
			return { after: editDeck(state, action.deck, returning(action.key, action.today)) };
		case 'erase':
			return { after: editDeck(state, action.deck, erasingResults(action.key, action.today)) };
		case 'record':
			return { after: recordResults(state, action.deck, action.results, action.today) };
	}
	throw new Error(`unknown action ${action.type}`);
}

describe('the stored deck examples', () => {
	test.each(EXAMPLES.map((example) => [example.name, example] as const))('%s', (_, example) => {
		const { after, result } = run(example);
		expect(after).toEqual(example.after === 'unchanged' ? stateOf(example.before) : example.after);
		if (example.result) expect(result).toEqual(example.result);
		if (example.dropped) expect(deckDroppedByNew(stateOf(example.before))?.id).toBe(example.dropped);
	});
});

const results = (...rights: boolean[]): { results: AnswerResult[] } => ({ results: rights.map((right) => ({ right, revealed: 0 })) });

describe('deleting an empty deck', () => {
	const stateWith = (cards: unknown[]) =>
		stateOf({ version: 2, current: 'a1', decks: [{ id: 'a1', name: 'A', updatedAt: '2026-12-07', cards }, { id: 'b2', name: 'B', updatedAt: '2026-12-01', cards: [] }, { id: 'c3', name: 'C', updatedAt: '2026-12-05', cards: [] }] });
	const typed = { ...typedCard({ entry: 'noun/gatve', cell: 'declension.plural.genitive', baseForm: 'gãtvė', label: 'Linksniavimas', forms: ['gãtvių'] }), addedAt: '2026-12-07', results: [] };

	test('a deck without cards goes, and the latest updated one becomes current', () => {
		const after = deleteEmptyDeck(stateWith([]), 'a1');
		expect(after.decks.map(({ id }) => id)).toEqual(['b2', 'c3']);
		expect(after.current).toBe('c3');
	});

	test.each([
		['a card', typed],
		['only a card of an unknown exercise', { ...typed, exercise: 'dictation', params: { later: true } }]
	])('a deck with %s stays', (_, card) => {
		const before = stateWith([card]);
		expect(deleteEmptyDeck(before, 'a1')).toEqual(before);
	});
});

describe('adding to a deck that need not be current', () => {
	const card = (i: number) => typedCard({ entry: `noun/${i}`, cell: 'declension.plural.genitive', baseForm: 'gãtvė', label: 'Linksniavimas', forms: ['gãtvių'] });
	const cards = (from: number, count: number) => Array.from({ length: count }, (_, i) => card(from + i));
	const stateWith = (held: NewCard[]) =>
		stateOf({ version: 2, current: 'a1', decks: [{ id: 'a1', name: 'A', updatedAt: '2026-12-01', cards: [] }, { id: 'b2', name: 'B', updatedAt: '2026-12-02', cards: held.map((c) => ({ ...c, addedAt: '2026-12-02', results: [] })) }] });

	test('the cards go to that deck, after its own; the current deck stays as it was and current', () => {
		const before = stateWith(cards(0, 1));
		const { state, added, full, deck } = addCardsTo(before, 'b2', cards(1, 2), '2026-12-28')!;
		expect([added, full]).toEqual([2, false]);
		expect(state.current).toBe('a1');
		expect(state.decks[0]).toEqual(before.decks[0]);
		expect(state.decks[1]).toBe(deck);
		expect(deck).toMatchObject({ updatedAt: '2026-12-28', cards: [{ key: card(0).key, addedAt: '2026-12-02' }, { key: card(1).key, addedAt: '2026-12-28' }, { key: card(2).key }] });
	});

	test('a card the deck holds is skipped, and nothing new leaves the state as it was', () => {
		const before = stateWith(cards(0, 2));
		expect(addCardsTo(before, 'b2', cards(0, 3), '2026-12-28')).toMatchObject({ added: 1, full: false });
		expect(addCardsTo(before, 'b2', cards(0, 2), '2026-12-28')).toEqual({ state: before, deck: before.decks[1], added: 0, full: false });
	});

	test('14 cards do not fit beside 295, and none is added; 5 do', () => {
		const before = stateWith(cards(0, 295));
		expect(addCardsTo(before, 'b2', cards(295, 14), '2026-12-28')).toEqual({ state: before, deck: before.decks[1], added: 0, full: true });
		expect(addCardsTo(before, 'b2', cards(295, 5), '2026-12-28')).toMatchObject({ added: 5, full: false });
	});

	test('a deck that is gone: null', () => {
		expect(addCardsTo(stateWith([]), 'c3', cards(0, 1), '2026-12-28')).toBeNull();
	});
});

describe('mastered and difficult cards', () => {
	test('right first time in each of the last 3 sessions: mastered', () => {
		expect(markOf(results(true, true, true))).toBe('mastered');
	});

	test('not right first time in 2 or 3 of the last 3: difficult', () => {
		expect(markOf(results(false, false, true))).toBe('difficult');
		expect(markOf(results(true, false, false))).toBe('difficult');
		expect(markOf(results(false, false, false))).toBe('difficult');
	});

	test('a grade counts in place of the check, and a right answer with letters revealed is not a full one', () => {
		const good: AnswerResult = { right: true, revealed: 0 };
		expect(markOf({ results: [good, good, { right: false, revealed: 0, self: 'good' }] })).toBe('mastered');
		expect(markOf({ results: [good, good, { right: true, revealed: 0.25 }] })).toBeNull();
		expect(markOf({ results: [{ ...good, self: 'again' }, good, { ...good, revealed: 1 }] })).toBe('difficult');
	});

	const RIGHT: AnswerResult = { right: true, revealed: 0 };
	const WRONG: AnswerResult = { right: false, revealed: 0 };
	const EASY: AnswerResult = { ...RIGHT, self: 'easy' };
	const HARD: AnswerResult = { ...RIGHT, self: 'hard' };
	const opened = (letters: number): AnswerResult => ({ right: true, revealed: letters / 6 });
	test.each<[string, AnswerResult[], ReturnType<typeof markOf>]>([
		['Lengva', [EASY], 'mastered'],
		['Gerai', [{ ...RIGHT, self: 'good' }], null],
		['Lengva after a wrong check', [{ ...WRONG, self: 'easy' }], 'mastered'],
		['Lengva, right', [EASY, RIGHT], 'mastered'],
		['Lengva, right, right, right', [EASY, RIGHT, RIGHT, RIGHT], 'mastered'],
		['Lengva, wrong', [EASY, WRONG], null],
		['Lengva, Dar kartą', [EASY, { ...RIGHT, self: 'again' }], null],
		['Lengva, Sunku', [EASY, HARD], null],
		['wrong, wrong, Lengva', [WRONG, WRONG, EASY], 'mastered'],
		['Sunku, right, Sunku', [HARD, RIGHT, HARD], 'difficult'],
		['Sunku, right, wrong', [HARD, RIGHT, WRONG], 'difficult'],
		['Sunku, right, right', [HARD, RIGHT, RIGHT], null],
		['right, right, 1 of 6 letters opened', [RIGHT, RIGHT, opened(1)], null],
		['3 of 6 letters opened twice, right', [opened(3), opened(3), RIGHT], 'difficult'],
		['2 of 6 letters opened twice, right', [opened(2), opened(2), RIGHT], null],
		['half opened, wrong, right', [opened(3), WRONG, RIGHT], 'difficult'],
		['right, right, 3 of 6 letters opened and graded Gerai', [RIGHT, RIGHT, { ...opened(3), self: 'good' }], 'mastered']
	])('%s', (_, given, mark) => {
		expect(markOf({ results: given })).toBe(mark);
	});

	test('one error in three, fewer than 3 sessions, or none: no mark', () => {
		expect(markOf(results(true, false, true))).toBeNull();
		expect(markOf(results(true, true))).toBeNull();
		expect(markOf(results())).toBeNull();
	});
});

describe('a card taken out of study', () => {
	const RETIRED = '2026-12-28';

	test('has its own mark, whatever its results give', () => {
		expect(markOf({ ...results(false, false), retiredAt: RETIRED })).toBe('retired');
		expect(markOf({ ...results(true, true, true), retiredAt: RETIRED })).toBe('retired');
		expect(isStudied({ retiredAt: RETIRED })).toBe(false);
	});

	test('a card mastered by its results is still studied', () => {
		expect(markOf(results(true, true, true))).toBe('mastered');
		expect(isStudied({})).toBe(true);
	});

	test('comes back with the mark its results give', () => {
		const typed = typedCard({ entry: 'noun/gatve', cell: 'declension.plural.accusative', baseForm: 'gãtvė', label: 'Linksniavimas', forms: ['gatvès'] });
		const before = stateOf({ version: 2, current: 'a1', decks: [{ id: 'a1', name: 'A', updatedAt: '2026-12-07', cards: [{ ...typed, addedAt: '2026-12-07', ...results(false, false) }] }] });
		const retired = editDeck(before, 'a1', retiring(typed.key, RETIRED));
		expect(markOf(retired.decks[0].cards[0])).toBe('retired');
		expect(markOf(editDeck(retired, 'a1', returning(typed.key, RETIRED)).decks[0].cards[0])).toBe('difficult');
	});

	test('a card or a deck that is gone changes nothing', () => {
		const before = stateOf({ version: 2, current: 'a1', decks: [{ id: 'a1', name: 'A', updatedAt: '2026-12-07', cards: [] }] });
		expect(editDeck(before, 'a1', retiring('noun/gatve#x', RETIRED))).toBe(before);
		expect(editDeck(before, 'b2', retiring('noun/gatve#x', RETIRED))).toBe(before);
	});
});

function memory() {
	const items = new Map<string, string>();
	return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value), removeItem: (key: string) => void items.delete(key), items };
}

describe('decks in local storage', () => {
	test('saved decks load back from the one key practice-decks', () => {
		const storage = memory();
		const decks = deckStorage(() => storage);
		const { state } = addCards(emptyDecks(), [typedCard({ entry: 'noun/gatve', cell: 'declension.plural.genitive', baseForm: 'gãtvė', label: 'Linksniavimas', forms: ['gãtvių'] })], '2026-12-08', () => 'k7f3q2');
		expect(decks.save(state)).toBe(true);
		expect([...storage.items.keys()]).toEqual([STORAGE_KEY]);
		expect(decks.load()).toEqual({ kind: 'ok', state });
	});

	test('storage that throws, refuses writes or is missing reads as unavailable and saves nothing', () => {
		const refusing = { ...memory(), setItem: () => { throw new Error('QuotaExceededError'); } };
		for (const storage of [() => { throw new Error('SecurityError'); }, () => null, () => refusing]) {
			const decks = deckStorage(storage);
			expect(decks.load()).toEqual({ kind: 'unavailable' });
			expect(decks.save(emptyDecks())).toBe(false);
		}
	});

	test('a later format version reads as newer, and text that is not decks as unreadable', () => {
		const storage = memory();
		storage.setItem(STORAGE_KEY, '{"version":3}');
		expect(deckStorage(() => storage).load()).toEqual({ kind: 'newer' });
		storage.setItem(STORAGE_KEY, 'not json');
		expect(deckStorage(() => storage).load()).toEqual({ kind: 'unreadable' });
	});
});

test('the progress of a deck counts every card once, by its mark or by whether it was ever answered', () => {
	const card = (rights: boolean[], retiredAt?: string) => ({ results: rights.map((right) => ({ right, revealed: 0 })), retiredAt });
	const cards = [card([true, true, true]), card([], '2026-12-20'), card([false, false], '2026-12-20'), card([true]), card([false]), card([false, false]), card([])];
	expect(deckProgress(cards)).toEqual({ learned: 3, learning: 2, difficult: 1, unseen: 1 });
	expect(deckProgress([])).toEqual({ learned: 0, learning: 0, difficult: 0, unseen: 0 });
});
