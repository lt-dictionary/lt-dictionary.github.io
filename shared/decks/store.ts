/**
 * The learner's decks as local storage holds them, read by the practice app and by the entry pages,
 * which add cards. The examples in checks/practice/deck-examples.json pin the format.
 */
import type { AnswerResult, Grade, NewCard, Schedule, StoredCard } from './cards';
import { readWordForm, typedCard } from './word-form';

export const STORAGE_KEY = 'practice-decks';
export const FORMAT_VERSION = 2;
export const CARD_LIMIT = 300;

/** `newLimited`: a day gives at most `newPerDay` new cards; without it a day gives them all, and `newPerDay` waits for the limit to be turned on again. */
export type Deck = { id: string; name: string; updatedAt: string; cards: StoredCard[]; newLimited?: true; newPerDay?: number };
export type Decks = { version: number; current: string | null; decks: Deck[] };

export const emptyDecks = (): Decks => ({ version: FORMAT_VERSION, current: null, decks: [] });
export const defaultDeckName = (today: string) => `Kaladė ${today}`;

const isString = (value: unknown): value is string => typeof value === 'string';

const GRADES: Record<Grade, true> = { again: true, hard: true, good: true, easy: true };

function validResult(value: unknown): value is AnswerResult {
	const result = value as AnswerResult;
	return (
		!!result &&
		typeof result.right === 'boolean' &&
		typeof result.revealed === 'number' &&
		(result.self === undefined || GRADES[result.self] === true) &&
		(result.answeredAt === undefined || isString(result.answeredAt))
	);
}

const STEPS: Record<NonNullable<Schedule['step']>, true> = { first: true, second: true, again: true };

const validSchedule = (schedule: Schedule) =>
	!!schedule && (schedule.step === undefined || STEPS[schedule.step] === true) && typeof schedule.interval === 'number' && typeof schedule.ease === 'number' && isString(schedule.dueAt);

/**
 * Only what every card has. Whether its exercise can show it is found when the card is opened, so
 * that one card of an exercise this page does not know leaves the other cards readable.
 */
function readCard(value: unknown): StoredCard | null {
	const card = value as StoredCard;
	const valid =
		!!card &&
		isString(card.key) &&
		isString(card.exercise) &&
		isString(card.input) &&
		isString(card.addedAt) &&
		(card.retiredAt === undefined || isString(card.retiredAt)) &&
		(card.schedule === undefined || validSchedule(card.schedule)) &&
		Array.isArray(card.results) &&
		card.results.every(validResult);
	return valid ? card : null;
}

/** A card of format version 1: a typed form with its fields on the card itself, and its results as right or wrong. */
function readFirstVersion(value: unknown): StoredCard | null {
	const card = value as { key: string; addedAt: string; results: boolean[] };
	const params = readWordForm(value);
	if (!params || !isString(card.key) || !isString(card.addedAt) || !Array.isArray(card.results) || !card.results.every((right) => typeof right === 'boolean')) return null;
	return { ...typedCard(params), key: card.key, addedAt: card.addedAt, results: card.results.map((right) => ({ right, revealed: 0 })) };
}

function readDeck(value: unknown, read: (card: unknown) => StoredCard | null): Deck | null {
	const deck = value as Deck;
	if (!deck || !isString(deck.id) || !isString(deck.name) || !isString(deck.updatedAt) || !Array.isArray(deck.cards)) return null;
	if ((deck.newLimited !== undefined && deck.newLimited !== true) || (deck.newPerDay !== undefined && typeof deck.newPerDay !== 'number')) return null;
	const cards = deck.cards.map(read);
	return cards.every((card): card is StoredCard => card !== null) ? { ...deck, cards } : null;
}

/**
 * The decks a stored text holds. `newer`: a format version this page does not know, which it must
 * neither change nor delete. `unreadable`: text that is not decks at all, left alone for the same
 * reason. Decks of version 1 come back as version 2 and are stored so with the next change.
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
	if ((value.version !== 1 && value.version !== FORMAT_VERSION) || !Array.isArray(value.decks)) return 'unreadable';
	const read = value.version === 1 ? readFirstVersion : readCard;
	const decks = value.decks.map((deck) => readDeck(deck, read));
	if (!decks.every((deck): deck is Deck => deck !== null)) return 'unreadable';
	return withCurrent({ version: FORMAT_VERSION, current: isString(value.current) ? value.current : null, decks });
}

const latest = (decks: Deck[]): Deck | undefined => decks.reduce<Deck | undefined>((best, deck) => (!best || deck.updatedAt > best.updatedAt ? deck : best), undefined);

/** Exactly one current deck whenever any deck exists: the latest updated, when the stored one is gone. */
export function withCurrent(state: Decks): Decks {
	if (!state.decks.length) return { ...state, current: null };
	if (state.decks.some((deck) => deck.id === state.current)) return state;
	return { ...state, current: latest(state.decks)!.id };
}

export const currentDeck = (state: Decks): Deck | undefined => state.decks.find((deck) => deck.id === state.current);

export const replaceDeck = (state: Decks, deck: Deck): Decks => ({ ...state, decks: state.decks.map((d) => (d.id === deck.id ? deck : d)) });

export type AddResult = { state: Decks; deck: Deck; added: number; full: boolean };

/**
 * Adds cards to a deck, whether or not it is current; null when the deck is gone. A card the deck holds
 * is skipped; when the rest would take the deck past CARD_LIMIT, nothing is added.
 */
export function addCardsTo(state: Decks, deckId: string, cards: NewCard[], today: string): AddResult | null {
	const deck = state.decks.find(({ id }) => id === deckId);
	if (!deck) return null;
	const held = new Set(deck.cards.map((card) => card.key));
	const fresh: StoredCard[] = [];
	for (const card of cards) {
		if (held.has(card.key)) continue;
		held.add(card.key);
		fresh.push({ key: card.key, exercise: card.exercise, input: card.input, params: card.params, addedAt: today, results: [] });
	}
	if (!fresh.length) return { state, deck, added: 0, full: false };
	if (deck.cards.length + fresh.length > CARD_LIMIT) return { state, deck, added: 0, full: true };
	const updated = { ...deck, updatedAt: today, cards: [...deck.cards, ...fresh] };
	return { state: replaceDeck(state, updated), deck: updated, added: fresh.length, full: false };
}

/** Adds cards to the current deck, as `addCardsTo` does, creating the first deck when there is none. */
export function addCards(state: Decks, cards: NewCard[], today: string, newId: () => string): AddResult {
	let next = state;
	let deck = currentDeck(state);
	if (!deck) {
		deck = { id: newId(), name: defaultDeckName(today), updatedAt: today, cards: [] };
		next = { ...state, current: deck.id, decks: [...state.decks, deck] };
	}
	return addCardsTo(next, deck.id, cards, today)!;
}
