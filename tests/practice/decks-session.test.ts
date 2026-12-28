import { describe, expect, test } from 'vitest';

import { passed, score } from '../../app/practice/result';
import { answer, asNew, chooseWord, finished, progressOf, type Session, sessionStore, startSession, withoutCard } from '../../app/practice/session';
import type { AnswerResult } from '../../shared/decks/cards';

const KEYS = ['A', 'B', 'C', 'D', 'E'];
const inOrder = (chosen = KEYS) => startSession('d1', KEYS, chosen, 'own', 'deck', () => 0);

const RIGHT: AnswerResult = { right: true, revealed: 0 };
const WRONG: AnswerResult = { right: false, revealed: 0 };
const given = (right: boolean) => (right ? RIGHT : WRONG);

/** The cards a session shows, answering each with `rightOf(card, attempt)`. */
function shown(session: Session, rightOf: (card: string, attempt: number) => boolean): string[] {
	const seen: string[] = [];
	while (!finished(session)) {
		const card = session.queue[0];
		seen.push(card);
		session = answer(session, given(rightOf(card, session.attempts[card] + 1)));
	}
	return seen;
}

describe('relearning within a session', () => {
	test('a card answered wrongly in the middle comes back 3 cards later', () => {
		expect(shown(inOrder(), (card, attempt) => card !== 'B' || attempt > 1)).toEqual(['A', 'B', 'C', 'D', 'E', 'B']);
	});

	test('the last card answered wrongly is shown again at once', () => {
		expect(shown(inOrder(), (card, attempt) => card !== 'E' || attempt > 1)).toEqual(['A', 'B', 'C', 'D', 'E', 'E']);
	});

	test('the session ends when every card has been answered right once, and counts the attempts', () => {
		let session = inOrder();
		for (const right of [true, false, true, true, true, true]) session = answer(session, given(right));
		expect(finished(session)).toBe(true);
		expect(session.attempts).toEqual({ A: 1, B: 2, C: 1, D: 1, E: 1 });
		expect(session.first).toEqual({ A: RIGHT, B: WRONG, C: RIGHT, D: RIGHT, E: RIGHT });
	});
});

describe('the score of an answer', () => {
	test.each<[AnswerResult, number]>([
		[RIGHT, 1],
		[WRONG, 0],
		[{ right: true, revealed: 1 / 3 }, 2 / 3],
		[{ right: true, revealed: 1 }, 0],
		[{ right: false, revealed: 1 / 3 }, 0],
		[{ ...RIGHT, self: 'again' }, 0],
		[{ ...RIGHT, self: 'hard' }, 0.5],
		[{ ...WRONG, self: 'good' }, 1],
		[{ ...WRONG, self: 'easy' }, 1]
	])('%o scores %d', (result, expected) => {
		expect(score(result)).toBeCloseTo(expected);
		expect(passed(result)).toBe(expected > 0);
	});

	test('a right answer with some letters revealed passes, and with every letter revealed the card comes back', () => {
		expect(answer(inOrder(), { right: true, revealed: 1 / 3 }).queue).toEqual(['B', 'C', 'D', 'E']);
		expect(answer(inOrder(), { right: true, revealed: 1 }).queue).toEqual(['B', 'C', 'D', 'A', 'E']);
	});

	test('a grade added to an answer replaces its result and counts one attempt', () => {
		const before = inOrder();
		const checked = answer(before, WRONG);
		const graded = answer(before, { ...WRONG, self: 'good' });
		expect(checked.queue).toEqual(['B', 'C', 'D', 'A', 'E']);
		expect(graded.queue).toEqual(['B', 'C', 'D', 'E']);
		expect(graded.attempts.A).toBe(1);
		expect(graded.first.A).toEqual({ right: false, revealed: 0, self: 'good' });
	});
});

describe('a card taken out of the session from its menu', () => {
	test('leaves the others in their order, with their answers', () => {
		const session = withoutCard(answer(inOrder(), RIGHT), 'B', false);
		expect(session).toMatchObject({ cards: ['A', 'C', 'D', 'E'], queue: ['C', 'D', 'E'], attempts: { A: 1, C: 0, D: 0, E: 0 }, first: { A: RIGHT }, deckCards: KEYS });
	});

	test('takes its earlier answer in the session with it', () => {
		const session = withoutCard(answer(inOrder(), WRONG), 'A', false);
		expect(session.first).toEqual({});
		expect(session.attempts).toEqual({ B: 0, C: 0, D: 0, E: 0 });
		expect(session.queue).toEqual(['B', 'C', 'D', 'E']);
	});

	test('the last card left ends the session, and the only card leaves it empty', () => {
		let session = inOrder();
		for (let i = 0; i < 4; i++) session = answer(session, RIGHT);
		const ended = withoutCard(session, 'E', false);
		expect(finished(ended)).toBe(true);
		expect(Object.keys(ended.first)).toEqual(['A', 'B', 'C', 'D']);
		expect(withoutCard(inOrder(['A']), 'A', false).cards).toEqual([]);
	});

	test('removed from the deck too, the session still resumes, unless another card was added meanwhile', () => {
		const storage = memory();
		const store = sessionStore(() => storage);
		const session = withoutCard(inOrder(), 'A', true);
		store.save(session);
		expect(store.load('d1', ['B', 'C', 'D', 'E'])?.queue[0]).toBe('B');
		expect(store.load('d1', ['B', 'C', 'D', 'E', 'F'])).toBeNull();
	});
});

describe('a card whose progress was erased', () => {
	test('comes next as a card not answered yet', () => {
		const erased = asNew(answer(inOrder(['A', 'B']), WRONG), 'A');
		expect(erased).toMatchObject({ queue: ['A', 'B'], attempts: { A: 0, B: 0 }, first: {} });
		expect(answer(erased, RIGHT)).toMatchObject({ first: { A: RIGHT }, attempts: { A: 1, B: 0 } });
	});
});

describe('the progress of a session', () => {
	const twelve = Array.from({ length: 12 }, (_, i) => `card ${i}`);
	const start = () => startSession('d1', twelve, twelve, 'own', 'deck', () => 0);
	const after = (...given: AnswerResult[]) => progressOf(given.reduce(answer, start()));

	test.each<[string, AnswerResult[], ReturnType<typeof progressOf>]>([
		['nothing answered', [], { right: 0, repeat: 0, open: 12 }],
		['two wrong, one right', [WRONG, WRONG, RIGHT], { right: 1, repeat: 2, open: 9 }],
		['the repeated card answered right', [WRONG, RIGHT, RIGHT, RIGHT, RIGHT], { right: 4, repeat: 0, open: 8 }],
		['a wrong answer graded Gerai', [{ ...WRONG, self: 'good' }], { right: 1, repeat: 0, open: 11 }]
	])('%s', (_, given, progress) => {
		expect(after(...given)).toEqual(progress);
	});
});

describe('setting up a session', () => {
	test('a card left out is not shown', () => {
		expect(inOrder(['A', 'C', 'D', 'E']).cards).toEqual(['A', 'C', 'D', 'E']);
	});

	test('the deck order keeps the deck’s order, whatever order the cards were chosen in', () => {
		expect(startSession('d1', KEYS, ['E', 'A', 'C'], 'own', 'deck', () => 0).cards).toEqual(['A', 'C', 'E']);
	});

	test('shuffling draws a new order from the random source', () => {
		const draws = [0, 0, 0, 0];
		expect(startSession('d1', KEYS, KEYS, 'own', 'shuffled', () => draws.shift() ?? 0).cards).toEqual(['B', 'C', 'D', 'E', 'A']);
	});
});

function memory() {
	const items = new Map<string, string>();
	return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value), removeItem: (key: string) => void items.delete(key), items };
}

describe('an unfinished session in local storage', () => {
	test('is kept under the deck’s id and resumed at its next card', () => {
		const storage = memory();
		const store = sessionStore(() => storage);
		const session = answer(inOrder(), RIGHT);
		store.save(session);
		expect([...storage.items.keys()]).toEqual(['practice-decks-session:d1']);
		expect(store.load('d1', KEYS)?.queue[0]).toBe('B');
	});

	test('is dropped when the deck’s cards changed since it started', () => {
		const storage = memory();
		const store = sessionStore(() => storage);
		store.save(answer(inOrder(), RIGHT));
		expect(store.load('d1', ['A', 'C', 'D', 'E'])).toBeNull();
		expect(storage.items.size).toBe(0);
	});
});

describe('the hint words chosen in a session', () => {
	test('a choice holds for its set, and a second set keeps the first choice', () => {
		const session = chooseWord(chooseWord(inOrder(), 'tenses.past', 'neseniai'), 'cases.genitive', '*');
		expect(session.words).toEqual({ 'tenses.past': 'neseniai', 'cases.genitive': '*' });
		expect(chooseWord(session, 'tenses.past', 'užvakar').words).toEqual({ 'tenses.past': 'užvakar', 'cases.genitive': '*' });
	});

	test('are kept with the session and resumed with it', () => {
		const storage = memory();
		const store = sessionStore(() => storage);
		store.save(chooseWord(answer(inOrder(), RIGHT), 'tenses.past', 'neseniai'));
		expect(store.load('d1', KEYS)?.words).toEqual({ 'tenses.past': 'neseniai' });
	});

	test('are absent from a session kept before words could be chosen, which still resumes', () => {
		const storage = memory();
		const store = sessionStore(() => storage);
		store.save(answer(inOrder(), RIGHT));
		const resumed = store.load('d1', KEYS);
		expect(resumed?.queue[0]).toBe('B');
		expect(resumed?.words).toBeUndefined();
	});
});

describe('a session stored in the mode write, before cards had their own way of answering', () => {
	const kept = { deck: 'd1', mode: 'write', order: 'deck', cards: KEYS, queue: ['C', 'D', 'B', 'E'], attempts: { A: 1, B: 1, C: 0, D: 0, E: 0 }, deckCards: KEYS };

	test('resumes as own, with the first answers its attempts tell', () => {
		const storage = memory();
		storage.setItem('practice-decks-session:d1', JSON.stringify(kept));
		const session = sessionStore(() => storage).load('d1', KEYS)!;
		expect(session.mode).toBe('own');
		expect(session.queue[0]).toBe('C');
		expect(session.first).toEqual({ A: RIGHT, B: WRONG });
		let ended = session;
		while (!finished(ended)) ended = answer(ended, RIGHT);
		expect(ended.first).toEqual({ A: RIGHT, B: WRONG, C: RIGHT, D: RIGHT, E: RIGHT });
	});

	test('a card answered right on its second attempt was wrong at first', () => {
		const storage = memory();
		storage.setItem('practice-decks-session:d1', JSON.stringify({ ...kept, queue: ['E'], attempts: { A: 1, B: 2, C: 1, D: 1, E: 0 } }));
		expect(sessionStore(() => storage).load('d1', KEYS)!.first.B).toEqual(WRONG);
	});
});
