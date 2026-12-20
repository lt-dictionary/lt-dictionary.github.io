/**
 * The add path of the learner's decks, which the practice app keeps under the same local storage
 * key. The practice app owns the format; this copy reads it and adds cards, and the examples file of
 * the practice app (checks/practice/deck-examples.json) pins both copies.
 */

export const STORAGE_KEY = 'practice-decks';
export const FORMAT_VERSION = 1;
export const CARD_LIMIT = 300;

export type Gender = 'masculine' | 'feminine';
/** A word of a phrase card: its entry and every stressed form of its cell. */
export type Part = { entry: string; forms: string[] };
export type NewCard = { entry: string; cell: string; baseForm: string; label: string; forms: string[]; gender?: Gender; parts?: Part[] };
export type Card = NewCard & { key: string; addedAt: string; results: boolean[] };
export type Deck = { id: string; name: string; updatedAt: string; cards: Card[] };
export type Decks = { version: number; current: string | null; decks: Deck[] };

export const cardKey = (entry: string, cell: string) => `${entry}#${cell}`;

/** A phrase card's key names its noun cell and then the entries of its other words. */
export const newCardKey = (form: NewCard) => cardKey(form.entry, form.cell) + (form.parts ?? []).slice(0, -1).map((part) => `+${part.entry}`).join('');

const isString = (value: unknown): value is string => typeof value === 'string';

const validPart = (part: Part) => !!part && isString(part.entry) && Array.isArray(part.forms) && part.forms.every(isString);

const validCard = (card: Card) =>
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
	(card.parts === undefined || (Array.isArray(card.parts) && card.parts.every(validPart)));

const validDeck = (deck: Deck) => !!deck && isString(deck.id) && isString(deck.name) && isString(deck.updatedAt) && Array.isArray(deck.cards) && deck.cards.every(validCard);

/** `newer` and `unreadable` are left as they are: a later version of the practice app may have written them. */
export function parseDecks(text: string | null): Decks | 'newer' | 'unreadable' {
	if (text === null) return { version: FORMAT_VERSION, current: null, decks: [] };
	let value: Decks;
	try {
		value = JSON.parse(text) as Decks;
	} catch {
		return 'unreadable';
	}
	if (!value || typeof value.version !== 'number') return 'unreadable';
	if (value.version > FORMAT_VERSION) return 'newer';
	if (value.version !== FORMAT_VERSION || !Array.isArray(value.decks) || !value.decks.every(validDeck)) return 'unreadable';
	const decks = value.decks;
	let current = isString(value.current) && decks.some((deck) => deck.id === value.current) ? value.current : null;
	if (current === null && decks.length) current = decks.reduce((best, deck) => (deck.updatedAt > best.updatedAt ? deck : best)).id;
	return { version: FORMAT_VERSION, current, decks };
}

export const currentDeck = (state: Decks): Deck | undefined => state.decks.find((deck) => deck.id === state.current);

function newCard(form: NewCard, key: string, today: string): Card {
	const card: Card = { key, entry: form.entry, cell: form.cell, baseForm: form.baseForm, label: form.label, forms: form.forms.slice(), addedAt: today, results: [] };
	if (form.gender) card.gender = form.gender;
	if (form.parts) card.parts = form.parts.map((part) => ({ entry: part.entry, forms: part.forms.slice() }));
	return card;
}

export type AddResult = { state: Decks; deck: Deck; added: number; full: boolean };

/** Adds forms to the current deck, creating `Kaladė <date>` when there is none; past CARD_LIMIT it adds nothing. */
export function addCards(state: Decks, forms: NewCard[], today: string, newId: () => string): AddResult {
	let next = state;
	let deck = currentDeck(state);
	if (!deck) {
		deck = { id: newId(), name: `Kaladė ${today}`, updatedAt: today, cards: [] };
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
	const updated = { ...deck, updatedAt: today, cards: deck.cards.concat(fresh) };
	return { state: { ...next, decks: next.decks.map((d) => (d.id === updated.id ? updated : d)) }, deck: updated, added: fresh.length, full: false };
}
