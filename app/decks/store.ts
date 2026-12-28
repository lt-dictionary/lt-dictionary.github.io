/** What the practice app does with the learner's decks; site/shared/decks/store.ts reads them and adds cards. */
import type { AnswerResult, StoredCard } from '../../shared/decks/cards';
import { type Deck, type Decks, parseDecks, replaceDeck, STORAGE_KEY, withCurrent } from '../../shared/decks/store';
import { score } from '../practice/result';

export const DECK_LIMIT = 10;
/** Results kept per card, newest last: the marks look at no more. */
export const RESULTS_KEPT = 3;

/** The score of the grade `hard` and of a right answer with half of its letters opened. */
const HARD_SCORE = 0.5;

export type Mark = 'mastered' | 'difficult' | null;

/** The deck that creating one more would delete, if the limit is reached. */
export function deckDroppedByNew(state: Decks): Deck | undefined {
	if (state.decks.length < DECK_LIMIT) return undefined;
	return state.decks.reduce((oldest, deck) => (deck.updatedAt < oldest.updatedAt ? deck : oldest));
}

/** A new empty deck, made current; past the limit, the deck with the earliest `updatedAt` goes. */
export function createDeck(state: Decks, name: string, today: string, id: string): Decks {
	const dropped = deckDroppedByNew(state);
	const kept = dropped ? state.decks.filter((deck) => deck !== dropped) : state.decks;
	return { ...state, current: id, decks: [...kept, { id, name, updatedAt: today, cards: [] }] };
}

export function renameDeck(state: Decks, id: string, name: string): Decks {
	const trimmed = name.trim();
	const deck = state.decks.find((d) => d.id === id);
	return deck && trimmed ? replaceDeck(state, { ...deck, name: trimmed }) : state;
}

export function deleteDeck(state: Decks, id: string): Decks {
	return withCurrent({ ...state, current: state.current === id ? null : state.current, decks: state.decks.filter((deck) => deck.id !== id) });
}

/** Judged by the stored cards and not by the page, on which another tab's new card may be missing still. */
export function deleteEmptyDeck(state: Decks, id: string): Decks {
	return state.decks.some((deck) => deck.id === id && deck.cards.length) ? state : deleteDeck(state, id);
}

export function setCurrent(state: Decks, id: string): Decks {
	return state.decks.some((deck) => deck.id === id) ? { ...state, current: id } : state;
}

export function removeCard(state: Decks, id: string, key: string, today: string): Decks {
	const deck = state.decks.find((d) => d.id === id);
	if (!deck || !deck.cards.some((card) => card.key === key)) return state;
	return replaceDeck(state, { ...deck, updatedAt: today, cards: deck.cards.filter((card) => card.key !== key) });
}

/** A finished session's results, the first answer to each card, by card key. */
export function recordResults(state: Decks, id: string, results: Record<string, AnswerResult>, today: string): Decks {
	const deck = state.decks.find((d) => d.id === id);
	if (!deck) return state;
	const cards = deck.cards.map((card) =>
		card.key in results ? { ...card, results: [...card.results, results[card.key]].slice(-RESULTS_KEPT) } : card
	);
	return replaceDeck(state, { ...deck, updatedAt: today, cards });
}

/** Mastered by full scores in every kept result, or at once by `easy`, until a result with a lower score follows it. */
export function markOf(card: Pick<StoredCard, 'results'>): Mark {
	const last = card.results.slice(-RESULTS_KEPT);
	let from = last.length;
	while (from > 0 && score(last[from - 1]) === 1) from--;
	const full = last.slice(from);
	if (full.length === RESULTS_KEPT || full.some(({ self }) => self === 'easy')) return 'mastered';
	if (last.filter((result) => score(result) <= HARD_SCORE).length >= 2) return 'difficult';
	return null;
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export type Loaded = { kind: 'ok'; state: Decks } | { kind: 'newer' } | { kind: 'unreadable' } | { kind: 'unavailable' };

/**
 * The decks in local storage. `storage` is a function, since reading `window.localStorage` itself
 * throws where storage is blocked; a test write tells a working store from one that refuses writes.
 */
export function deckStorage(storage: () => Store | null) {
	const store = (): Store | null => {
		try {
			const found = storage();
			if (!found) return null;
			found.setItem(`${STORAGE_KEY}-test`, '1');
			found.removeItem(`${STORAGE_KEY}-test`);
			return found;
		} catch {
			return null;
		}
	};
	return {
		load(): Loaded {
			const found = store();
			if (!found) return { kind: 'unavailable' };
			const parsed = parseDecks(found.getItem(STORAGE_KEY));
			return typeof parsed === 'string' ? { kind: parsed } : { kind: 'ok', state: parsed };
		},
		/** False when the write failed, such as on a full quota. */
		save(state: Decks): boolean {
			try {
				const found = store();
				if (!found) return false;
				found.setItem(STORAGE_KEY, JSON.stringify(state));
				return true;
			} catch {
				return false;
			}
		}
	};
}

/** Six base-36 characters from the browser's random source. */
export function randomId(): string {
	const bytes = new Uint8Array(6);
	window.crypto.getRandomValues(bytes);
	let id = '';
	for (let i = 0; i < bytes.length; i++) id += (bytes[i] % 36).toString(36);
	return id;
}
