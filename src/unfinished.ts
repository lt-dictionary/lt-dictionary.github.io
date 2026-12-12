/**
 * The unfinished deck sessions the practice app keeps in local storage, read the way the practice
 * app resumes them (practice/src/decks/session.ts, practice/src/decks/store.ts). The two sites are
 * published from different repositories, so this is a read-only copy of their format; the examples
 * in practice/checks/session-examples.json pin it for both. Nothing here writes: a session the
 * practice app would drop is only left out, and the practice app drops it itself.
 */

export const DECKS_KEY = 'practice-decks';
export const SESSION_KEY = 'practice-decks-session:';
const FORMAT_VERSION = 1;

export type Mode = 'write' | 'flashcards';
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

/** Decks of format version 1 only: a later version is the practice app's to read, and unreadable decks list nothing. */
function decksOf(value: unknown): Deck[] {
	const state = value as { version?: unknown; decks?: unknown };
	if (!state || state.version !== FORMAT_VERSION || !Array.isArray(state.decks)) return [];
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
	if (!session || (session.mode !== 'write' && session.mode !== 'flashcards')) return null;
	if (!isStrings(session.cards) || !isStrings(session.queue) || !isStrings(session.deckCards)) return null;
	if (!session.queue.length || !sameKeys(session.deckCards, deck.keys)) return null;
	return { deck: deck.id, name: deck.name, mode: session.mode, answered: session.cards.length - session.queue.length, total: session.cards.length };
}

/** `storage` is a function, since reading `window.localStorage` itself throws where storage is blocked. */
export function readUnfinished(storage: () => Reader | null): Unfinished[] {
	try {
		const store = storage();
		if (!store) return [];
		const found: Unfinished[] = [];
		for (const deck of decksOf(parse(store.getItem(DECKS_KEY)))) {
			const unfinished = unfinishedOf(deck, parse(store.getItem(SESSION_KEY + deck.id)));
			if (unfinished) found.push(unfinished);
		}
		return found;
	} catch {
		return [];
	}
}
