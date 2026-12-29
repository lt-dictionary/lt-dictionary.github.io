/**
 * A study session over a deck: the queue of its cards, where a card in a step of minutes comes back
 * once its time has come, and its place in local storage until it ends.
 */
import type { AnswerResult, Grade, Schedule } from '../../shared/decks/cards';
import { gradeOf } from './result';
import { shuffled } from './shuffled';

export const SESSION_KEY = 'practice-decks-session:';

/** `own`: each card in its own way of answering. `flashcards`: the learner reveals every answer and grades it. */
export type Mode = 'own' | 'flashcards';
export type Order = 'shuffled' | 'deck';

/**
 * `cards`: the session's card keys in the order first shown. `queue`: the cards the session is not done
 * with, the one shown first. `deckCards`: the deck's card keys when the session started; a session over
 * a deck whose cards changed since is not resumed. `words`: the hint words chosen, by set
 * (`tenses.past`: `neseniai`); a session kept before hint words could be chosen has none.
 * `firstGrades`: the grade of each answered card's first answer. `unrecorded`: the first answers of a session
 * kept from before answers were recorded at once, which its deck does not hold yet.
 */
export type Session = { deck: string; mode: Mode; order: Order; cards: string[]; queue: string[]; attempts: Record<string, number>; firstGrades: Record<string, Grade>; deckCards: string[]; words?: Record<string, string>; unrecorded?: Record<string, AnswerResult> };

/** A whole number from 0 to `below - 1` drawn from the browser's random source. */
export function cryptoRandom(below: number): number {
	const value = new Uint32Array(1);
	window.crypto.getRandomValues(value);
	return value[0] % below;
}

export function startSession(deck: string, deckCards: string[], chosen: string[], mode: Mode, order: Order, random: (below: number) => number): Session {
	const picked = new Set(chosen);
	const inDeckOrder = deckCards.filter((key) => picked.has(key));
	const cards = order === 'shuffled' ? shuffled(inDeckOrder, random) : inDeckOrder;
	const attempts: Record<string, number> = {};
	for (const key of cards) attempts[key] = 0;
	return { deck, mode, order, cards, queue: cards.slice(), attempts, firstGrades: {}, deckCards: deckCards.slice() };
}

/**
 * The card to show next: one in a step whose time has come, else one in no step, else the one in a step with
 * the earliest time, which then comes early. `last` is passed over while there is another.
 */
function nextCard(queue: string[], last: string, scheduleOf: (key: string) => Schedule | undefined, now: Date): string {
	const others = queue.filter((key) => key !== last);
	const waiting = others.filter((key) => scheduleOf(key)?.step).sort((a, b) => (scheduleOf(a)!.dueAt < scheduleOf(b)!.dueAt ? -1 : 1));
	const [earliest] = waiting;
	if (earliest !== undefined && scheduleOf(earliest)!.dueAt <= now.toISOString()) return earliest;
	return others.filter((key) => waiting.indexOf(key) < 0)[0] ?? earliest ?? last;
}

/** The session after a graded answer to the card shown. `scheduleOf` gives the schedules the cards have after it. */
export function answer(session: Session, grade: Grade, scheduleOf: (key: string) => Schedule | undefined, now: Date): Session {
	const [card, ...rest] = session.queue;
	if (card === undefined) return session;
	const attempts = { ...session.attempts, [card]: session.attempts[card] + 1 };
	const firstGrades = card in session.firstGrades ? session.firstGrades : { ...session.firstGrades, [card]: grade };
	const queue = scheduleOf(card)?.step ? [...rest, card] : rest;
	if (!queue.length) return { ...session, attempts, firstGrades, queue };
	const next = nextCard(queue, card, scheduleOf, now);
	return { ...session, attempts, firstGrades, queue: [next, ...queue.filter((key) => key !== next)] };
}

/**
 * The session without a card, as if it had never been in it. `fromDeck`: the card left the deck too, whose
 * keys the session must match to be resumed. Only that key goes, so that a card another tab added still ends the session.
 */
export function withoutCard(session: Session, key: string, fromDeck: boolean): Session {
	const others = (keys: string[]) => keys.filter((other) => other !== key);
	const { [key]: _attempts, ...attempts } = session.attempts;
	const { [key]: _first, ...firstGrades } = session.firstGrades;
	return { ...session, cards: others(session.cards), queue: others(session.queue), attempts, firstGrades, deckCards: fromDeck ? others(session.deckCards) : session.deckCards };
}

/** The session with a card back as its next one and not answered yet. */
export function asNew(session: Session, key: string): Session {
	const { [key]: _first, ...firstGrades } = session.firstGrades;
	return { ...session, queue: [key, ...session.queue.filter((other) => other !== key)], attempts: { ...session.attempts, [key]: 0 }, firstGrades };
}

/** `right`: done with. `repeat`: answered and still to come back. `open`: not answered yet. */
export type Progress = { right: number; repeat: number; open: number };

export function progressOf({ cards, queue, attempts }: Pick<Session, 'cards' | 'queue' | 'attempts'>): Progress {
	const repeat = queue.filter((key) => attempts[key] > 0).length;
	return { right: cards.length - queue.length, repeat, open: queue.length - repeat };
}

export const finished = (session: Pick<Session, 'queue'>) => session.queue.length === 0;

/** The session with `word` chosen for the hint word set `set`, for every later card of that set. */
export const chooseWord = (session: Session, set: string, word: string): Session => ({ ...session, words: { ...session.words, [set]: word } });

/**
 * Sessions kept from before: with `first` in place of `firstGrades` before answers were recorded at once, and,
 * before cards had their own way of answering, with `write` for `own` and only the attempts to tell a first answer.
 */
type Kept = Omit<Session, 'mode' | 'firstGrades'> & { mode: Mode | 'write'; first?: Record<string, AnswerResult>; firstGrades?: Session['firstGrades'] };

function restored(kept: Kept): Session | null {
	const mode = kept.mode === 'write' ? 'own' : kept.mode;
	if (mode !== 'own' && mode !== 'flashcards') return null;
	if (kept.firstGrades) return { ...kept, mode, firstGrades: kept.firstGrades };
	const { first: known, ...rest } = kept;
	const first: Record<string, AnswerResult> = known ?? {};
	const firstGrades: Session['firstGrades'] = {};
	for (const key of kept.cards) {
		const attempts = kept.attempts[key];
		if (!known && attempts) first[key] = { right: attempts === 1 && !kept.queue.includes(key), revealed: 0 };
		if (first[key]) firstGrades[key] = gradeOf(first[key]);
	}
	return { ...rest, mode, firstGrades, unrecorded: first };
}

const sameKeys = (a: string[], b: string[]) => a.length === b.length && a.every((key, i) => key === b[i]);

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** The unfinished session of each deck. Storage that throws makes sessions run without being kept. */
export function sessionStore(storage: () => Store | null) {
	const attempt = <T>(action: (store: Store) => T, fallback: T): T => {
		try {
			const store = storage();
			return store ? action(store) : fallback;
		} catch {
			return fallback;
		}
	};
	const clear = (deck: string) => attempt((store) => store.removeItem(SESSION_KEY + deck), undefined);
	return {
		/** The deck's unfinished session, unless the deck's cards changed since it started; such a session is dropped. */
		load(deck: string, deckCards: string[]): Session | null {
			const kept = attempt((store) => {
				const text = store.getItem(SESSION_KEY + deck);
				return text ? (JSON.parse(text) as Kept) : null;
			}, null);
			if (!kept || !Array.isArray(kept.queue) || !Array.isArray(kept.deckCards) || finished(kept)) return null;
			if (!sameKeys(kept.deckCards, deckCards)) {
				clear(deck);
				return null;
			}
			return restored(kept);
		},
		save(session: Session): void {
			attempt((store) => store.setItem(SESSION_KEY + session.deck, JSON.stringify(session)), undefined);
		},
		clear
	};
}
