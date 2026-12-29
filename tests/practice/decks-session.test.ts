import { describe, expect, test } from 'vitest';

import { answer as answerCard, asNew, chooseWord, finished, progressOf, type Session, sessionStore, startSession, withoutCard } from '../../app/practice/session';
import { after } from '../../app/practice/schedule';
import type { AnswerResult, Grade, Schedule } from '../../shared/decks/cards';

const KEYS = ['A', 'B', 'C', 'D', 'E'];
const inOrder = (chosen = KEYS) => startSession('d1', KEYS, chosen, 'own', 'deck', () => 0);

const RIGHT: AnswerResult = { right: true, revealed: 0 };
const WRONG: AnswerResult = { right: false, revealed: 0 };
const NOW = new Date('2026-12-29T12:00:00');
const seconds = (count: number) => new Date(NOW.getTime() + count * 1000);

/** Answers the card shown as the only thing known of the deck: a grade other than `easy` leaves a new card in a step. */
const answer = (session: Session, grade: Grade) => run(session, {}, [[grade, 0]]).session;

/** Answers the cards shown one after another, each with a grade at a number of seconds; gives the cards in the order shown. */
function run(session: Session, schedules: Record<string, Schedule>, given: [Grade, number][]) {
	const known = { ...schedules };
	const shown: string[] = [];
	for (const [grade, at] of given) {
		const card = session.queue[0];
		shown.push(card);
		known[card] = after(known[card], grade, seconds(at));
		session = answerCard(session, grade, (key) => known[key], seconds(at));
	}
	return { session, shown: [...shown, ...session.queue.slice(0, 1)] };
}

describe('relearning within a session', () => {
	const DUE: Schedule = { interval: 8, ease: 2.5, dueAt: '2026-12-29' };

	test('a wrong card comes back after the cards not answered yet while its minute has not passed', () => {
		const { session, shown } = run(inOrder(), {}, [['easy', 0], ['again', 5], ['easy', 10], ['easy', 15], ['easy', 20], ['easy', 25]]);
		expect(shown).toEqual(['A', 'B', 'C', 'D', 'E', 'B']);
		expect(finished(session)).toBe(true);
		expect(session.attempts).toEqual({ A: 1, B: 2, C: 1, D: 1, E: 1 });
		expect(session.firstGrades).toEqual({ A: 'easy', B: 'again', C: 'easy', D: 'easy', E: 'easy' });
	});

	test('once its time has come it is the next card, and not before', () => {
		expect(run(inOrder(), {}, [['easy', 0], ['again', 0], ['easy', 20], ['easy', 70]]).shown).toEqual(['A', 'B', 'C', 'D', 'B']);
	});

	test('the only card left is shown again at once', () => {
		expect(run(inOrder(['E']), {}, [['again', 0], ['again', 1]]).shown).toEqual(['E', 'E', 'E']);
	});

	test('of cards in a step the earliest comes first, but not twice in a row while there is another', () => {
		expect(run(inOrder(['A', 'B']), {}, [['good', 0], ['again', 5], ['again', 10]]).shown).toEqual(['A', 'B', 'A', 'B']);
	});

	test('a due card is done with after one right answer, a new one after two', () => {
		const { session, shown } = run(inOrder(['A', 'B']), { A: DUE }, [['good', 0], ['good', 5], ['good', 10]]);
		expect(shown).toEqual(['A', 'B', 'B']);
		expect(finished(session)).toBe(true);
	});

	test('a card due later is done with after a right answer, and comes back after Dar kartą', () => {
		const later = { ...DUE, dueAt: '2027-01-12' };
		expect(run(inOrder(['A', 'B']), { A: later, B: later }, [['again', 0], ['good', 5]]).shown).toEqual(['A', 'B', 'A']);
	});
});

describe('a card taken out of the session from its menu', () => {
	test('leaves the others in their order, with their answers', () => {
		const session = withoutCard(answer(inOrder(), 'easy'), 'B', false);
		expect(session).toMatchObject({ cards: ['A', 'C', 'D', 'E'], queue: ['C', 'D', 'E'], attempts: { A: 1, C: 0, D: 0, E: 0 }, firstGrades: { A: 'easy' }, deckCards: KEYS });
	});

	test('takes its earlier answer in the session with it', () => {
		const session = withoutCard(answer(inOrder(), 'again'), 'A', false);
		expect(session.firstGrades).toEqual({});
		expect(session.attempts).toEqual({ B: 0, C: 0, D: 0, E: 0 });
		expect(session.queue).toEqual(['B', 'C', 'D', 'E']);
	});

	test('the last card left ends the session, and the only card leaves it empty', () => {
		let session = inOrder();
		for (let i = 0; i < 4; i++) session = answer(session, 'easy');
		const ended = withoutCard(session, 'E', false);
		expect(finished(ended)).toBe(true);
		expect(Object.keys(ended.firstGrades)).toEqual(['A', 'B', 'C', 'D']);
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
		const erased = asNew(answer(inOrder(['A', 'B']), 'again'), 'A');
		expect(erased).toMatchObject({ queue: ['A', 'B'], attempts: { A: 0, B: 0 }, firstGrades: {} });
		expect(answer(erased, 'easy')).toMatchObject({ firstGrades: { A: 'easy' }, attempts: { A: 1, B: 0 } });
	});
});

describe('the progress of a session', () => {
	const twelve = Array.from({ length: 12 }, (_, i) => `card ${i}`);
	const start = () => startSession('d1', twelve, twelve, 'own', 'deck', () => 0);

	test.each<[string, Grade[], ReturnType<typeof progressOf>]>([
		['nothing answered', [], { right: 0, repeat: 0, open: 12 }],
		['two wrong, one done', ['again', 'again', 'easy'], { right: 1, repeat: 2, open: 9 }],
		['a new card right once', ['good'], { right: 0, repeat: 1, open: 11 }]
	])('%s', (_, given, progress) => {
		expect(progressOf(run(start(), {}, given.map((grade) => [grade, 0])).session)).toEqual(progress);
	});

	test('a repeated card done with', () => {
		const { session } = run(startSession('d1', twelve, twelve.slice(0, 2), 'own', 'deck', () => 0), {}, [['again', 0], ['easy', 1], ['easy', 2]]);
		expect(progressOf(session)).toEqual({ right: 2, repeat: 0, open: 0 });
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
		const session = answer(inOrder(), 'easy');
		store.save(session);
		expect([...storage.items.keys()]).toEqual(['practice-decks-session:d1']);
		expect(store.load('d1', KEYS)?.queue[0]).toBe('B');
	});

	test('is dropped when the deck’s cards changed since it started', () => {
		const storage = memory();
		const store = sessionStore(() => storage);
		store.save(answer(inOrder(), 'easy'));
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
		store.save(chooseWord(answer(inOrder(), 'easy'), 'tenses.past', 'neseniai'));
		expect(store.load('d1', KEYS)?.words).toEqual({ 'tenses.past': 'neseniai' });
	});

	test('are absent from a session kept before words could be chosen, which still resumes', () => {
		const storage = memory();
		const store = sessionStore(() => storage);
		store.save(answer(inOrder(), 'easy'));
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
		expect(session.unrecorded).toEqual({ A: RIGHT, B: WRONG });
		expect(session.firstGrades).toEqual({ A: 'good', B: 'again' });
		let ended = session;
		while (!finished(ended)) ended = answer(ended, 'easy');
		expect(ended.firstGrades).toEqual({ A: 'good', B: 'again', C: 'easy', D: 'easy', E: 'easy' });
	});

	test('a card answered right on its second attempt was wrong at first', () => {
		const storage = memory();
		storage.setItem('practice-decks-session:d1', JSON.stringify({ ...kept, queue: ['E'], attempts: { A: 1, B: 2, C: 1, D: 1, E: 0 } }));
		expect(sessionStore(() => storage).load('d1', KEYS)!.firstGrades.B).toBe('again');
	});
});

describe('a session stored before answers were recorded at once', () => {
	const first = { A: { ...RIGHT, answeredAt: '2026-12-27' }, B: { ...WRONG, self: 'good' as const } };
	const { firstGrades: _, ...session } = inOrder();
	const kept = { ...session, queue: ['C', 'D', 'E'], attempts: { ...session.attempts, A: 1, B: 1 }, first };

	test('resumes with its first answers still to be recorded', () => {
		const storage = memory();
		storage.setItem('practice-decks-session:d1', JSON.stringify(kept));
		const resumed = sessionStore(() => storage).load('d1', KEYS)!;
		expect(resumed).toMatchObject({ queue: ['C', 'D', 'E'], firstGrades: { A: 'good', B: 'good' }, unrecorded: first });
		expect(resumed).not.toHaveProperty('first');
	});

	test('a session of today has none to record', () => {
		const storage = memory();
		const store = sessionStore(() => storage);
		store.save(answer(inOrder(), 'easy'));
		expect(store.load('d1', KEYS)!.unrecorded).toBeUndefined();
	});
});
