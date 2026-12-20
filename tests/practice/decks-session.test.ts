import { describe, expect, test } from 'vitest';

import { answer, chooseWord, finished, rightFirstTime, type Session, sessionStore, startSession } from '../../app/decks/session';

const KEYS = ['A', 'B', 'C', 'D', 'E'];
const inOrder = (chosen = KEYS) => startSession('d1', KEYS, chosen, 'write', 'deck', () => 0);

/** The cards a session shows, answering each with `rightOf(card, attempt)`. */
function shown(session: Session, rightOf: (card: string, attempt: number) => boolean): string[] {
	const seen: string[] = [];
	while (!finished(session)) {
		const card = session.queue[0];
		seen.push(card);
		session = answer(session, rightOf(card, session.attempts[card] + 1));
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
		shown(session, (card, attempt) => card !== 'B' || attempt > 1);
		for (const right of [true, false, true, true, true, true]) session = answer(session, right);
		expect(finished(session)).toBe(true);
		expect(session.attempts).toEqual({ A: 1, B: 2, C: 1, D: 1, E: 1 });
		expect(rightFirstTime(session)).toEqual({ A: true, B: false, C: true, D: true, E: true });
	});
});

describe('setting up a session', () => {
	test('a card left out is not shown', () => {
		expect(inOrder(['A', 'C', 'D', 'E']).cards).toEqual(['A', 'C', 'D', 'E']);
	});

	test('the deck order keeps the deck’s order, whatever order the cards were chosen in', () => {
		expect(startSession('d1', KEYS, ['E', 'A', 'C'], 'write', 'deck', () => 0).cards).toEqual(['A', 'C', 'E']);
	});

	test('shuffling draws a new order from the random source', () => {
		const draws = [0, 0, 0, 0];
		expect(startSession('d1', KEYS, KEYS, 'write', 'shuffled', () => draws.shift() ?? 0).cards).toEqual(['B', 'C', 'D', 'E', 'A']);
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
		const session = answer(inOrder(), true);
		store.save(session);
		expect([...storage.items.keys()]).toEqual(['practice-decks-session:d1']);
		expect(store.load('d1', KEYS)?.queue[0]).toBe('B');
	});

	test('is dropped when the deck’s cards changed since it started', () => {
		const storage = memory();
		const store = sessionStore(() => storage);
		store.save(answer(inOrder(), true));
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
		store.save(chooseWord(answer(inOrder(), true), 'tenses.past', 'neseniai'));
		expect(store.load('d1', KEYS)?.words).toEqual({ 'tenses.past': 'neseniai' });
	});

	test('are absent from a session kept before words could be chosen, which still resumes', () => {
		const storage = memory();
		const store = sessionStore(() => storage);
		store.save(answer(inOrder(), true));
		const resumed = store.load('d1', KEYS);
		expect(resumed?.queue[0]).toBe('B');
		expect(resumed?.words).toBeUndefined();
	});
});
