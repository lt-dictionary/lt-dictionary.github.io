import { describe, expect, test } from 'vitest';

import { bringsAnything, type DeckOutcome, joinCard, joining } from '../../app/decks/join';
import { markOf } from '../../app/decks/store';
import { scheduleOf } from '../../app/practice/schedule';
import type { AnswerResult, Grade, Schedule, StoredCard } from '../../shared/decks/cards';
import { type Deck, type Decks, emptyDecks } from '../../shared/decks/store';

const NOW = new Date('2026-12-30T12:00:00Z');
const TODAY = '2026-12-30';
const [MONDAY, TUESDAY] = ['2026-12-28', '2026-12-29'];

const card = (key: string, rest: Partial<StoredCard> = {}): StoredCard => ({ key, exercise: 'word-form', input: 'enter-answer', params: {}, addedAt: '2026-12-01', results: [], ...rest });
const on = (answeredAt: string | undefined, self: Grade = 'good'): AnswerResult => ({ right: self !== 'again', revealed: 0, self, ...(answeredAt && { answeredAt }) });
const due = (dueAt: string, interval = 8, ease = 2.5): Schedule => ({ interval, ease, dueAt });
const answered = (day: string, dueAt: string) => card('gatviu', { results: [on(day)], schedule: due(dueAt) });
const deck = (id: string, cards: StoredCard[], rest: Partial<Deck> = {}): Deck => ({ id, name: id, updatedAt: '2026-12-10', cards, ...rest });
const decks = (...all: Deck[]): Decks => ({ version: 2, current: all[0]?.id ?? null, decks: all });
const many = (count: number, prefix = 'k') => Array.from({ length: count }, (_, i) => card(`${prefix}${i}`));
const kinds = (all: DeckOutcome[]) => all.map(({ kind }) => kind);

describe('the schedule of a card on both sides', () => {
	test('the later day stays, whichever side has it', () => {
		const [older, later] = [answered(MONDAY, '2026-12-31'), answered(TUESDAY, '2027-01-06')];
		expect(joinCard(older, later, NOW).schedule).toEqual(later.schedule);
		expect(joinCard(later, older, NOW).schedule).toEqual(later.schedule);
	});
	test('on the same day the earlier showing stays', () => {
		expect(joinCard(answered(TUESDAY, '2027-01-01'), answered(TUESDAY, '2026-12-31'), NOW).schedule!.dueAt).toBe('2026-12-31');
	});
	test('a side that never answered gives way', () => {
		const mine = answered(MONDAY, '2026-12-31');
		expect(joinCard(card('gatviu'), mine, NOW)).toMatchObject({ results: mine.results, schedule: mine.schedule });
		expect(joinCard(mine, card('gatviu'), NOW)).toBe(mine);
	});

	const sides: Record<string, StoredCard> = {
		'never answered': card('gatviu'),
		'no day kept': card('gatviu', { results: [on(undefined)] }),
		'no schedule kept': card('gatviu', { results: [on(TUESDAY)] }),
		monday: answered(MONDAY, '2027-03-01'),
		'in a step': card('gatviu', { results: [on(TUESDAY)], schedule: { step: 'second', interval: 0, ease: 2.5, dueAt: '2026-12-29T18:10:00.000Z' } }),
		'in a later step': card('gatviu', { results: [on(TUESDAY)], schedule: { step: 'again', interval: 0, ease: 2.5, dueAt: '2026-12-29T19:00:00.000Z' } }),
		'due before the step': answered(TUESDAY, '2026-12-29'),
		'due later': answered(TUESDAY, '2027-01-06'),
		'shorter interval': card('gatviu', { results: [on(TUESDAY)], schedule: due('2027-01-06', 7) }),
		'lower ease': card('gatviu', { results: [on(TUESDAY)], schedule: due('2027-01-06', 8, 2.3) })
	};
	const pairs = Object.keys(sides).flatMap((a) => Object.keys(sides).map((b): [string, string] => [a, b]));
	test.each(pairs)('both devices end alike: %s, %s', (a, b) => {
		const [one, other] = [joinCard(sides[a], sides[b], NOW), joinCard(sides[b], sides[a], NOW)];
		expect(scheduleOf(one, NOW)).toEqual(scheduleOf(other, NOW));
		expect(joinCard(one, sides[b], NOW)).toBe(one);
	});
	test.each([
		['in a step', 'in a later step'],
		['in a step', 'due before the step'],
		['due before the step', 'due later'],
		['shorter interval', 'due later'],
		['lower ease', 'due later'],
		['due later', 'monday'],
		['monday', 'no day kept'],
		['no day kept', 'never answered']
	])('%s stays before %s', (stays, goes) => expect(joinCard(sides[goes], sides[stays], NOW).schedule).toEqual(scheduleOf(sides[stays], NOW)));
});

describe('the results of a card on both sides', () => {
	test('by their days, so that the card is difficult', () => {
		const joined = joinCard(card('gatviu', { results: [on(MONDAY, 'hard')], schedule: due('2026-12-30') }), card('gatviu', { results: [on(TUESDAY, 'again')], schedule: due('2026-12-30') }), NOW);
		expect(joined.results).toEqual([on(MONDAY, 'hard'), on(TUESDAY, 'again')]);
		expect(markOf(joined)).toBe('difficult');
	});
	test('the last three days', () => {
		const mine = card('gatviu', { results: ['2026-12-01', '2026-12-02', '2026-12-03'].map((day) => on(day)), schedule: due('2026-12-05') });
		const joined = joinCard(mine, card('gatviu', { results: [on('2026-12-04')], schedule: due('2026-12-12') }), NOW);
		expect(joined.results.map(({ answeredAt }) => answeredAt)).toEqual(['2026-12-02', '2026-12-03', '2026-12-04']);
	});
	test('one for a day, and those without a day, from the side that stays', () => {
		const mine = card('gatviu', { results: [on(undefined, 'hard'), on(TUESDAY, 'easy')], schedule: due('2027-01-06') });
		const theirs = card('gatviu', { results: [on(undefined, 'good'), on(TUESDAY, 'again')], schedule: due('2026-12-30') });
		expect(joinCard(mine, theirs, NOW).results).toEqual(theirs.results);
		expect(joinCard(theirs, mine, NOW)).toBe(theirs);
	});
});

describe('loading deletes nothing', () => {
	test('a card the file does not have stays, and one removed here comes back', () => {
		const [both, extra] = [decks(deck('a', [card('gatves'), card('gatviu', { results: [on(MONDAY)] })])), decks(deck('a', [card('gatves')]))];
		expect(joining(both, extra, NOW).state).toBe(both);
		const { state, decks: outcomes } = joining(extra, both, NOW);
		expect(state.decks[0].cards).toEqual(both.decks[0].cards);
		expect(outcomes).toEqual([{ id: 'a', name: 'a', kind: 'joined', added: 1, updated: 0 }]);
	});
	test('erased progress comes back', () => {
		const theirs = answered(MONDAY, '2026-12-31');
		expect(joinCard(card('gatviu'), theirs, NOW)).toEqual(theirs);
	});
	test('a card taken out of study on one side is out of it', () => {
		const retired = card('gatviu', { retiredAt: MONDAY });
		expect(joinCard(card('gatviu'), retired, NOW).retiredAt).toBe(MONDAY);
		expect(joinCard(retired, answered(TUESDAY, '2027-01-06'), NOW).retiredAt).toBe(MONDAY);
	});
});

describe('decks', () => {
	test('are the same by id, and keep their name, limit and order', () => {
		const mine = decks(deck('a', [card('gatves'), card('gatviu')], { name: 'Gatvės', newLimited: true, newPerDay: 20 }));
		const { state } = joining(mine, decks(deck('a', [card('gatviu'), card('gatvems')], { name: 'Gatvė ir kt.' })), NOW);
		expect(state.decks).toEqual([{ ...mine.decks[0], updatedAt: TODAY, cards: [card('gatves'), card('gatviu'), card('gatvems')] }]);
	});
	test('of one name and two ids are two decks, the new one as the file has it', () => {
		const theirs = deck('b', [card('gatviu')], { name: 'Kaladė 2026-12-08', newLimited: true, newPerDay: 5 });
		const { state, decks: outcomes } = joining(decks(deck('a', [], { name: 'Kaladė 2026-12-08' })), decks(theirs), NOW);
		expect(state.decks[1]).toEqual(theirs);
		expect(outcomes).toEqual([{ id: 'b', name: 'Kaladė 2026-12-08', kind: 'new', cards: 1, loaded: true }]);
	});
	test('in an empty browser are those of the file, with its current one', () => {
		const file = { ...decks(deck('a', [card('gatves')]), deck('b', [])), current: 'b' };
		expect(joining(emptyDecks(), file, NOW).state).toEqual(file);
	});
	test('keep the current deck of the browser', () => expect(joining(decks(deck('a', [])), decks(deck('b', [])), NOW).state.current).toBe('a'));
	test('an id or a key twice in a file is one deck or card', () => {
		const { state } = joining(emptyDecks(), decks(deck('a', [card('gatves'), card('gatves')]), deck('a', [card('gatviu')])), NOW);
		expect(state.decks.map(({ cards }) => cards.map(({ key }) => key))).toEqual([['gatves', 'gatviu']]);
	});
});

test('the same file again brings nothing', () => {
	const file = decks(deck('a', [answered(TUESDAY, '2026-12-31'), card('gatvems')]), deck('b', [card('gatves')]));
	const { state } = joining(decks(deck('a', [answered(TUESDAY, '2027-01-06'), card('gatves')])), file, NOW);
	const again = joining(state, file, NOW);
	expect(again.state).toBe(state);
	expect(bringsAnything(again)).toBe(false);
});

describe('limits', () => {
	const eight = Array.from({ length: 8 }, (_, i) => deck(`m${i}`, []));
	const three = [deck('n1', [], { updatedAt: '2026-12-01' }), deck('n2', [], { updatedAt: '2026-12-03' }), deck('n3', [], { updatedAt: '2026-12-02' })];
	const added = (state: Decks) => state.decks.slice(8).map(({ id }) => id);

	test('the latest updated of the new decks fit', () => {
		const joined = joining(decks(...eight), decks(...three), NOW);
		expect(joined.places).toBe(2);
		expect(added(joined.state)).toEqual(['n2', 'n3']);
	});
	test('or those chosen', () => expect(added(joining(decks(...eight), decks(...three), NOW, ['n1']).state)).toEqual(['n1']));
	test('a chosen deck without a place is not loaded, and no deck goes', () => {
		const full = decks(...eight, deck('x1', []), deck('x2', []));
		const joined = joining(full, decks(three[0]), NOW, ['n1']);
		expect(joined.state).toBe(full);
		expect(joined.decks).toEqual([{ id: 'n1', name: 'n1', kind: 'new', cards: 0, loaded: false }]);
		expect(bringsAnything(joined)).toBe(true);
	});
	test('a deck both have is joined whatever is chosen', () => {
		const { state } = joining(decks(...eight), decks(deck('m0', [card('gatves')]), ...three), NOW, []);
		expect(state.decks[0].cards).toHaveLength(1);
		expect(added(state)).toEqual([]);
	});
	test('a deck that would hold 301 cards stays as it was, and the others are loaded', () => {
		const mine = decks(deck('a', many(290)));
		const joined = joining(mine, decks(deck('a', many(11, 'x')), deck('b', [])), NOW);
		expect(kinds(joined.decks)).toEqual(['too large', 'new']);
		expect(joined.state.decks[0]).toBe(mine.decks[0]);
		expect(joined.state.decks).toHaveLength(2);
		expect(kinds(joining(mine, decks(deck('a', many(10, 'x'))), NOW).decks)).toEqual(['joined']);
	});
	test('a new deck of 301 cards takes no place', () => {
		const joined = joining(decks(...eight), decks(deck('big', many(301), { updatedAt: '2026-12-09' }), ...three), NOW);
		expect(kinds(joined.decks)[0]).toBe('too large');
		expect(added(joined.state)).toEqual(['n2', 'n3']);
	});
});
