/**
 * The learner's decks of cards in the browser's local storage. The dictionary website's entry
 * pages write the same key with their own copy of the add path (website/src/deck/store.ts), so the
 * format is a contract between two sites published from different repositories; the examples in
 * checks/deck-examples.json pin it for both.
 */

export const STORAGE_KEY = 'practice-decks';
export const FORMAT_VERSION = 1;
export const DECK_LIMIT = 10;
export const CARD_LIMIT = 300;
/** Results kept per card, newest last: the marks look at no more. */
export const RESULTS_KEPT = 3;

export type Gender = 'masculine' | 'feminine';
/** A word of a phrase card: its entry and every stressed form of its cell. */
export type Part = { entry: string; forms: string[] };
/**
 * A form as an entry page offers it, before it becomes a card of a deck. `gender`: the noun's, kept
 * so that a hint's numeral agrees. `parts`: the words of a phrase card, pronoun first and noun last;
 * a page built before phrase cards reads such a card as a plain one, with `forms` the whole phrase.
 */
export type NewCard = { entry: string; cell: string; baseForm: string; label: string; forms: string[]; gender?: Gender; parts?: Part[] };
/** `results`: right first time or not, in the deck's last sessions that included the card, oldest first. */
export type Card = NewCard & { key: string; addedAt: string; results: boolean[] };
export type Deck = { id: string; name: string; updatedAt: string; cards: Card[] };
export type Decks = { version: number; current: string | null; decks: Deck[] };

export type Mark = 'mastered' | 'difficult' | null;

export const cardKey = (entry: string, cell: string) => `${entry}#${cell}`;

/** A phrase card's key names its noun cell and then the entries of its other words. */
export const newCardKey = (form: NewCard) => cardKey(form.entry, form.cell) + (form.parts ?? []).slice(0, -1).map((part) => `+${part.entry}`).join('');
export const emptyDecks = (): Decks => ({ version: FORMAT_VERSION, current: null, decks: [] });
export const defaultDeckName = (today: string) => `Kaladė ${today}`;

const isString = (value: unknown): value is string => typeof value === 'string';

const validPart = (part: Part) => !!part && isString(part.entry) && Array.isArray(part.forms) && part.forms.every(isString);

function validCard(value: unknown): value is Card {
	const card = value as Card;
	return (
		!!card &&
		isString(card.key) &&
		isString(card.entry) &&
		isString(card.cell) &&
		isString(card.baseForm) &&
		isString(card.label) &&
		isString(card.addedAt) &&
		Array.isArray(card.forms) &&
		card.forms.every(isString) &&
		Array.isArray(card.results) &&
		card.results.every((r) => typeof r === 'boolean') &&
		(card.gender === undefined || card.gender === 'masculine' || card.gender === 'feminine') &&
		(card.parts === undefined || (Array.isArray(card.parts) && card.parts.every(validPart)))
	);
}

function validDeck(value: unknown): value is Deck {
	const deck = value as Deck;
	return !!deck && isString(deck.id) && isString(deck.name) && isString(deck.updatedAt) && Array.isArray(deck.cards) && deck.cards.every(validCard);
}

/**
 * The decks a stored text holds. `newer`: a format version this page does not know, which it must
 * neither change nor delete. `unreadable`: text that is not decks at all, left alone for the same
 * reason.
 */
export function parseDecks(text: string | null): Decks | 'newer' | 'unreadable' {
	if (text === null) return emptyDecks();
	let value: Decks;
	try {
		value = JSON.parse(text) as Decks;
	} catch {
		return 'unreadable';
	}
	if (!value || typeof value.version !== 'number') return 'unreadable';
	if (value.version > FORMAT_VERSION) return 'newer';
	if (value.version !== FORMAT_VERSION || !Array.isArray(value.decks) || !value.decks.every(validDeck)) return 'unreadable';
	return withCurrent({ version: FORMAT_VERSION, current: isString(value.current) ? value.current : null, decks: value.decks });
}

const latest = (decks: Deck[]): Deck | undefined => decks.reduce<Deck | undefined>((best, deck) => (!best || deck.updatedAt > best.updatedAt ? deck : best), undefined);

/** Exactly one current deck whenever any deck exists: the latest updated, when the stored one is gone. */
function withCurrent(state: Decks): Decks {
	if (!state.decks.length) return { ...state, current: null };
	if (state.decks.some((deck) => deck.id === state.current)) return state;
	return { ...state, current: latest(state.decks)!.id };
}

export const currentDeck = (state: Decks): Deck | undefined => state.decks.find((deck) => deck.id === state.current);

const replaceDeck = (state: Decks, deck: Deck): Decks => ({ ...state, decks: state.decks.map((d) => (d.id === deck.id ? deck : d)) });

function newCard(form: NewCard, key: string, today: string): Card {
	const card: Card = { key, entry: form.entry, cell: form.cell, baseForm: form.baseForm, label: form.label, forms: form.forms.slice(), addedAt: today, results: [] };
	if (form.gender) card.gender = form.gender;
	if (form.parts) card.parts = form.parts.map((part) => ({ entry: part.entry, forms: part.forms.slice() }));
	return card;
}

export type AddResult = { state: Decks; deck: Deck; added: number; full: boolean };

/**
 * Adds forms to the current deck, creating the first deck when there is none. A form the deck holds
 * is skipped; when the rest would take the deck past CARD_LIMIT, nothing is added.
 */
export function addCards(state: Decks, forms: NewCard[], today: string, newId: () => string): AddResult {
	let next = state;
	let deck = currentDeck(state);
	if (!deck) {
		deck = { id: newId(), name: defaultDeckName(today), updatedAt: today, cards: [] };
		next = { ...state, current: deck.id, decks: [...state.decks, deck] };
	}
	const held = new Set(deck.cards.map((card) => card.key));
	const fresh: Card[] = [];
	for (const form of forms) {
		const key = newCardKey(form);
		if (held.has(key)) continue;
		held.add(key);
		fresh.push(newCard(form, key, today));
	}
	if (!fresh.length) return { state: next, deck, added: 0, full: false };
	if (deck.cards.length + fresh.length > CARD_LIMIT) return { state: next, deck, added: 0, full: true };
	const updated = { ...deck, updatedAt: today, cards: [...deck.cards, ...fresh] };
	return { state: replaceDeck(next, updated), deck: updated, added: fresh.length, full: false };
}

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

export function setCurrent(state: Decks, id: string): Decks {
	return state.decks.some((deck) => deck.id === id) ? { ...state, current: id } : state;
}

export function removeCard(state: Decks, id: string, key: string, today: string): Decks {
	const deck = state.decks.find((d) => d.id === id);
	if (!deck || !deck.cards.some((card) => card.key === key)) return state;
	return replaceDeck(state, { ...deck, updatedAt: today, cards: deck.cards.filter((card) => card.key !== key) });
}

/** A finished session's results, right first time or not, by card key. */
export function recordResults(state: Decks, id: string, results: Record<string, boolean>, today: string): Decks {
	const deck = state.decks.find((d) => d.id === id);
	if (!deck) return state;
	const cards = deck.cards.map((card) =>
		card.key in results ? { ...card, results: [...card.results, results[card.key]].slice(-RESULTS_KEPT) } : card
	);
	return replaceDeck(state, { ...deck, updatedAt: today, cards });
}

export function markOf(card: Card): Mark {
	const last = card.results.slice(-RESULTS_KEPT);
	if (last.length === RESULTS_KEPT && last.every((right) => right)) return 'mastered';
	if (last.filter((right) => !right).length >= 2) return 'difficult';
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
