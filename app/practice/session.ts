/**
 * A study session over a deck: the queue of its cards, where a wrongly answered card comes back
 * RELEARN_GAP cards later, and its place in local storage until it ends.
 */
import type { AnswerResult } from '../../shared/decks/cards';
import { passed } from './result';
import { shuffled } from './shuffled';

export const RELEARN_GAP = 3;
export const SESSION_KEY = 'practice-decks-session:';

/** `own`: each card in its own way of answering. `flashcards`: the learner reveals every answer and grades it. */
export type Mode = 'own' | 'flashcards';
export type Order = 'shuffled' | 'deck';

/**
 * `cards`: the session's card keys in the order first shown. `queue`: the cards still to be answered
 * right, the next first. `deckCards`: the deck's card keys when the session started; a session over
 * a deck whose cards changed since is not resumed. `words`: the hint words chosen, by set
 * (`tenses.past`: `neseniai`); a session kept before hint words could be chosen has none. `first`:
 * the result of each answered card's first answer, which is the one its deck records.
 */
export type Session = { deck: string; mode: Mode; order: Order; cards: string[]; queue: string[]; attempts: Record<string, number>; first: Record<string, AnswerResult>; deckCards: string[]; words?: Record<string, string> };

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
	return { deck, mode, order, cards, queue: cards.slice(), attempts, first: {}, deckCards: deckCards.slice() };
}

/**
 * The session after an answer to its next card. Applied to the same session again, a changed result
 * replaces the earlier one and does not count as another attempt.
 */
export function answer(session: Session, result: AnswerResult): Session {
	const [card, ...rest] = session.queue;
	if (card === undefined) return session;
	const attempts = { ...session.attempts, [card]: session.attempts[card] + 1 };
	const first = card in session.first ? session.first : { ...session.first, [card]: result };
	if (!passed(result)) rest.splice(Math.min(RELEARN_GAP, rest.length), 0, card);
	return { ...session, attempts, first, queue: rest };
}

/**
 * The session without a card, as if it had never been in it. `fromDeck`: the card left the deck too, whose
 * keys the session must match to be resumed. Only that key goes, so that a card another tab added still ends the session.
 */
export function withoutCard(session: Session, key: string, fromDeck: boolean): Session {
	const others = (keys: string[]) => keys.filter((other) => other !== key);
	const { [key]: _attempts, ...attempts } = session.attempts;
	const { [key]: _first, ...first } = session.first;
	return { ...session, cards: others(session.cards), queue: others(session.queue), attempts, first, deckCards: fromDeck ? others(session.deckCards) : session.deckCards };
}

/** The session with a card back as its next one and not answered yet. */
export function asNew(session: Session, key: string): Session {
	const { [key]: _first, ...first } = session.first;
	return { ...session, queue: [key, ...session.queue.filter((other) => other !== key)], attempts: { ...session.attempts, [key]: 0 }, first };
}

/** `right`: answered. `repeat`: answered wrongly and still to come back. `open`: not answered yet. */
export type Progress = { right: number; repeat: number; open: number };

export function progressOf({ cards, queue, attempts }: Pick<Session, 'cards' | 'queue' | 'attempts'>): Progress {
	const repeat = queue.filter((key) => attempts[key] > 0).length;
	return { right: cards.length - queue.length, repeat, open: queue.length - repeat };
}

export const finished = (session: Pick<Session, 'queue'>) => session.queue.length === 0;

/** The session with `word` chosen for the hint word set `set`, for every later card of that set. */
export const chooseWord = (session: Session, set: string, word: string): Session => ({ ...session, words: { ...session.words, [set]: word } });

/** Sessions kept before cards had their own way of answering: `own` was `write`, and only the attempts told a card's first answer. */
type Kept = Omit<Session, 'mode' | 'first'> & { mode: Mode | 'write'; first?: Session['first'] };

function restored(kept: Kept): Session | null {
	const mode = kept.mode === 'write' ? 'own' : kept.mode;
	if (mode !== 'own' && mode !== 'flashcards') return null;
	if (kept.first) return { ...kept, mode, first: kept.first };
	const first: Session['first'] = {};
	for (const key of kept.cards) {
		const attempts = kept.attempts[key];
		if (attempts) first[key] = { right: attempts === 1 && !kept.queue.includes(key), revealed: 0 };
	}
	return { ...kept, mode, first };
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
