/**
 * A study session over a deck: the queue of its cards, where a wrongly answered card comes back
 * RELEARN_GAP cards later, and its place in local storage until it ends.
 */

export const RELEARN_GAP = 3;
export const SESSION_KEY = 'practice-decks-session:';

export type Mode = 'write' | 'flashcards';
export type Order = 'shuffled' | 'deck';

/**
 * `cards`: the session's card keys in the order first shown. `queue`: the cards still to be answered
 * right, the next first. `deckCards`: the deck's card keys when the session started; a session over
 * a deck whose cards changed since is not resumed. `words`: the hint words chosen, by set
 * (`tenses.past`: `neseniai`); a session kept before hint words could be chosen has none.
 */
export type Session = { deck: string; mode: Mode; order: Order; cards: string[]; queue: string[]; attempts: Record<string, number>; deckCards: string[]; words?: Record<string, string> };

/** A whole number from 0 to `below - 1` drawn from the browser's random source. */
export function cryptoRandom(below: number): number {
	const value = new Uint32Array(1);
	window.crypto.getRandomValues(value);
	return value[0] % below;
}

export function startSession(deck: string, deckCards: string[], chosen: string[], mode: Mode, order: Order, random: (below: number) => number): Session {
	const picked = new Set(chosen);
	const cards = deckCards.filter((key) => picked.has(key));
	if (order === 'shuffled')
		for (let i = cards.length - 1; i > 0; i--) {
			const j = random(i + 1);
			const swap = cards[i];
			cards[i] = cards[j];
			cards[j] = swap;
		}
	const attempts: Record<string, number> = {};
	for (const key of cards) attempts[key] = 0;
	return { deck, mode, order, cards, queue: cards.slice(), attempts, deckCards: deckCards.slice() };
}

export function answer(session: Session, right: boolean): Session {
	const [card, ...rest] = session.queue;
	if (card === undefined) return session;
	const attempts = { ...session.attempts, [card]: session.attempts[card] + 1 };
	if (!right) rest.splice(Math.min(RELEARN_GAP, rest.length), 0, card);
	return { ...session, attempts, queue: rest };
}

export const finished = (session: Session) => session.queue.length === 0;

/** The session with `word` chosen for the hint word set `set`, for every later card of that set. */
export const chooseWord = (session: Session, set: string, word: string): Session => ({ ...session, words: { ...session.words, [set]: word } });

/** Each card of a finished session: right on the first attempt or not. */
export function rightFirstTime(session: Session): Record<string, boolean> {
	const results: Record<string, boolean> = {};
	for (const key of session.cards) results[key] = session.attempts[key] === 1;
	return results;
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
				return text ? (JSON.parse(text) as Session) : null;
			}, null);
			if (!kept || !Array.isArray(kept.queue) || !Array.isArray(kept.deckCards) || finished(kept)) return null;
			if (!sameKeys(kept.deckCards, deckCards)) {
				clear(deck);
				return null;
			}
			return kept;
		},
		save(session: Session): void {
			attempt((store) => store.setItem(SESSION_KEY + session.deck, JSON.stringify(session)), undefined);
		},
		clear
	};
}
