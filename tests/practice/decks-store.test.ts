import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

import {
	answering,
	createDeck,
	deckDroppedByNew,
	deckProgress,
	deckStorage,
	deleteDeck,
	deleteEmptyDeck,
	editDeck,
	erasingResults,
	forToday,
	isStudied,
	limitingNew,
	markOf,
	nextDay,
	recordingKept,
	removeCard,
	renameDeck,
	retiring,
	returning,
	setCurrent,
	settingNewPerDay
} from '../../app/decks/store';
import type { AnswerResult, Grade, NewCard, Schedule, StoredCard } from '../../shared/decks/cards';
import { addCards, addCardsTo, type Deck, type Decks, emptyDecks, parseDecks, STORAGE_KEY } from '../../shared/decks/store';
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
		case 'answer':
			return { after: editDeck(state, action.deck, answering(action.key, action.result, new Date(action.now))) };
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

describe('difficult cards', () => {
	const RIGHT: AnswerResult = { right: true, revealed: 0 };
	const WRONG: AnswerResult = { right: false, revealed: 0 };
	const graded = (...grades: Grade[]): AnswerResult[] => grades.map((self) => ({ ...RIGHT, self }));
	test.each<[string, AnswerResult[], ReturnType<typeof markOf>]>([
		['Dar kartą, Gerai, Sunku', graded('again', 'good', 'hard'), 'difficult'],
		['Sunku twice', graded('hard', 'hard'), 'difficult'],
		['Sunku once', graded('hard', 'good', 'good'), null],
		['Lengva three times', graded('easy', 'easy', 'easy'), null],
		['wrong twice, without a grade', [WRONG, RIGHT, WRONG], 'difficult'],
		['letters opened twice, without a grade', [{ ...RIGHT, revealed: 1 / 6 }, { ...RIGHT, revealed: 1 }, RIGHT], 'difficult'],
		['wrong by the check but graded Gerai', [{ ...WRONG, self: 'good' }, { ...WRONG, self: 'good' }], null],
		['one wrong answer', [WRONG], null],
		['no answer', [], null]
	])('%s', (_, given, mark) => {
		expect(markOf({ results: given })).toBe(mark);
	});
});

describe('answers recorded in a deck', () => {
	const NOW = new Date('2026-12-29T12:00:00');
	const card = (name: string, more: Partial<StoredCard> = {}): StoredCard => ({ ...typedCard({ entry: `noun/${name}`, cell: 'c', baseForm: name, label: 'L', forms: [name] }), key: name, addedAt: '2026-12-01', results: [], ...more });
	const deckOf = (cards: StoredCard[], more: Partial<Deck> = {}): Deck => ({ id: 'a1', name: 'A', updatedAt: '2026-12-01', cards, ...more });
	const due = (dueAt: string, interval = 8): { schedule: Schedule } => ({ schedule: { interval, ease: 2.5, dueAt } });
	const answers = (deck: Deck, ...given: [string, Grade, string?][]) => given.reduce((d, [key, self, now]) => answering(key, { right: self !== 'again', revealed: 0, self }, now ? new Date(now) : NOW)(d), deck);
	const today = (deck: Deck, now = NOW) => {
		const { due, fresh } = forToday(deck, deck.cards.filter(isStudied), now);
		return [due.length, fresh.length];
	};
	const next = (deck: Deck) => nextDay(deck, deck.cards.filter(isStudied), NOW);

	test('a day keeps its first answer alone, and every answer moves the schedule', () => {
		const deck = answers(deckOf([card('a'), card('b')]), ['a', 'again'], ['a', 'good'], ['a', 'good']);
		expect(deck.cards[0].results).toEqual([{ right: false, revealed: 0, self: 'again', answeredAt: '2026-12-29' }]);
		expect(deck.cards[0].schedule).toEqual({ interval: 1, ease: 2.5, dueAt: '2026-12-30' });
		expect(deck.cards[1]).toEqual(card('b'));
		expect(deck.updatedAt).toBe('2026-12-29');
	});

	test('the first answers of the last 3 days are kept', () => {
		const deck = answers(deckOf([card('a')]), ['a', 'again', '2026-12-26T12:00:00'], ['a', 'good', '2026-12-27T12:00:00'], ['a', 'good', '2026-12-28T12:00:00'], ['a', 'hard']);
		expect(deck.cards[0].results.map(({ self, answeredAt }) => [self, answeredAt])).toEqual([['good', '2026-12-27'], ['good', '2026-12-28'], ['hard', '2026-12-29']]);
	});

	test('a card gone from the deck leaves it as it was', () => {
		const deck = deckOf([card('a')]);
		expect(answers(deck, ['b', 'good'])).toBe(deck);
	});

	test('erased, a card is new again', () => {
		expect(erasingResults('a', '2026-12-29')(answers(deckOf([card('a')]), ['a', 'easy'])).cards[0]).toEqual(card('a'));
	});

	test('the answers of a session kept from before are recorded on their days', () => {
		const deck = recordingKept({ a: { right: true, revealed: 0, answeredAt: '2026-12-27' }, b: { right: false, revealed: 0 } }, NOW)(deckOf([card('a'), card('b'), card('c')]));
		expect(deck.cards.map(({ results }) => results[0]?.answeredAt)).toEqual(['2026-12-27', '2026-12-29', undefined]);
		expect(deck.cards.map(({ schedule }) => schedule?.step)).toEqual(['second', 'first', undefined]);
		expect(deck.updatedAt).toBe('2026-12-29');
	});

	test('for today: the due cards and the new ones, without those out of study', () => {
		const cards = [card('a', due('2026-12-29')), card('b', due('2026-12-20')), card('c', due('2026-12-30')), card('d'), card('e'), card('f', { retiredAt: '2026-12-20' })];
		expect(today(deckOf(cards))).toEqual([2, 2]);
	});

	test('a number of new cards per day leaves the due ones alone and takes the first in the deck', () => {
		const deck = deckOf([card('a', due('2026-12-29')), ...['b', 'c', 'd'].map((name) => card(name))], { newLimited: true, newPerDay: 2 });
		const { fresh } = forToday(deck, deck.cards, NOW);
		expect(fresh.map(({ key }) => key)).toEqual(['b', 'c']);
		expect(today(deck)).toEqual([1, 2]);
	});

	test('new cards started today count toward the number, also those out of study since, and not those of other days', () => {
		const cards = Array.from({ length: 42 }, (_, i) => card(`k${i}`));
		const deck = limitingNew(true)(deckOf(cards));
		expect(today(deck)).toEqual([0, 20]);
		const started = answers(deck, ...cards.slice(0, 15).map(({ key }): [string, Grade] => [key, 'easy']));
		expect(today(started)).toEqual([0, 5]);
		expect(today(retiring('k0', '2026-12-29')(started))).toEqual([0, 5]);
		expect(today(started, new Date('2026-12-30T12:00:00'))).toEqual([0, 20]);
		expect(today(settingNewPerDay(30)(started))).toEqual([0, 15]);
		expect(today(settingNewPerDay(10)(started))).toEqual([0, 0]);
		expect(today(limitingNew(false)(started))).toEqual([0, 27]);
	});

	test('the number of new cards stays with the deck while it is not used, and changes no date', () => {
		const deck = limitingNew(false)(settingNewPerDay(5)(limitingNew(true)(deckOf([]))));
		expect(deck).toEqual(deckOf([], { newPerDay: 5 }));
	});

	test('the next day: the earliest due date with its cards', () => {
		expect(next(deckOf([card('a', due('2027-01-06')), card('b', due('2027-01-06')), card('c', due('2027-02-01'))]))).toEqual({ day: '2027-01-06', count: 2 });
		expect(next(deckOf([card('a', { ...due('2026-12-30'), retiredAt: '2026-12-29' })]))).toBeNull();
		expect(next(deckOf([]))).toBeNull();
	});

	test('new cards held back count for tomorrow, up to the number', () => {
		const cards = Array.from({ length: 42 }, (_, i) => card(`k${i}`, i < 20 ? { ...due('2026-12-30', 1), results: [{ right: true, revealed: 0, answeredAt: '2026-12-29' }] } : {}));
		const deck = limitingNew(true)(deckOf(cards));
		expect(today(deck)).toEqual([0, 0]);
		expect(next(deck)).toEqual({ day: '2026-12-30', count: 40 });
		expect(next(deckOf([card('a')], { newLimited: true, newPerDay: 0 }))).toBeNull();
	});

	test('the progress of a deck counts every card once', () => {
		const cards = [card('a', due('2026-12-30')), card('b', due('2026-12-29')), ...answers(deckOf([card('c')]), ['c', 'good']).cards, card('d'), card('e', { ...due('2026-12-29'), retiredAt: '2026-12-20' }), card('f', results(true))];
		expect(deckProgress(cards, NOW)).toEqual({ later: 1, due: 3, fresh: 1, retired: 1 });
		expect(deckProgress([], NOW)).toEqual({ later: 0, due: 0, fresh: 0, retired: 0 });
	});
});

describe('a card taken out of study', () => {
	const RETIRED = '2026-12-28';

	test('has its own mark, whatever its results give', () => {
		expect(markOf({ ...results(false, false), retiredAt: RETIRED })).toBe('retired');
		expect(isStudied({ retiredAt: RETIRED })).toBe(false);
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
