/**
 * The unfinished deck sessions the practice app keeps in local storage, read the way the practice
 * app resumes them (app/practice/session.ts, which html/ may not import); the examples in
 * checks/practice/session-examples.json pin both. Nothing here writes: a session the practice app
 * would drop is only left out, and the practice app drops it itself.
 */
import { FORMAT_VERSION, STORAGE_KEY } from '../../shared/decks/store';

export const SESSION_KEY = 'practice-decks-session:';

export type Mode = 'own' | 'flashcards';
export type Unfinished = { deck: string; name: string; mode: Mode; answered: number; total: number };

type Reader = Pick<Storage, 'getItem'>;

const isString = (value: unknown): value is string => typeof value === 'string';
const isStrings = (value: unknown): value is string[] => Array.isArray(value) && value.every(isString);

function parse(text: string | null): unknown {
	if (text === null) return null;
	try {
		return JSON.parse(text);
	} catch {
		return null;
	}
}

type Deck = { id: string; name: string; keys: string[] };

/** Only what every version up to this one has: a deck's name and its cards' keys. A later version and unreadable decks list nothing. */
function decksOf(value: unknown): Deck[] {
	const state = value as { version?: unknown; decks?: unknown };
	if (!state || (state.version !== 1 && state.version !== FORMAT_VERSION) || !Array.isArray(state.decks)) return [];
	const decks: Deck[] = [];
	for (const deck of state.decks as { id?: unknown; name?: unknown; cards?: unknown }[]) {
		if (!deck || !isString(deck.id) || !isString(deck.name) || !Array.isArray(deck.cards)) return [];
		const keys = (deck.cards as { key?: unknown }[]).map((card) => card && card.key);
		if (!isStrings(keys)) return [];
		decks.push({ id: deck.id, name: deck.name, keys });
	}
	return decks;
}

const sameKeys = (a: string[], b: string[]) => a.length === b.length && a.every((key, i) => key === b[i]);

function unfinishedOf(deck: Deck, value: unknown): Unfinished | null {
	const session = value as { mode?: unknown; cards?: unknown; queue?: unknown; deckCards?: unknown };
	if (!session) return null;
	// Sessions kept before cards had their own way of answering name the mode `write`.
	const mode = session.mode === 'write' ? 'own' : session.mode;
	if (mode !== 'own' && mode !== 'flashcards') return null;
	if (!isStrings(session.cards) || !isStrings(session.queue) || !isStrings(session.deckCards)) return null;
	if (!session.queue.length || !sameKeys(session.deckCards, deck.keys)) return null;
	return { deck: deck.id, name: deck.name, mode, answered: session.cards.length - session.queue.length, total: session.cards.length };
}

/** `storage` is a function, since reading `window.localStorage` itself throws where storage is blocked. */
export function readUnfinished(storage: () => Reader | null): Unfinished[] {
	try {
		const store = storage();
		if (!store) return [];
		const found: Unfinished[] = [];
		for (const deck of decksOf(parse(store.getItem(STORAGE_KEY)))) {
			const unfinished = unfinishedOf(deck, parse(store.getItem(SESSION_KEY + deck.id)));
			if (unfinished) found.push(unfinished);
		}
		return found;
	} catch {
		return [];
	}
}
