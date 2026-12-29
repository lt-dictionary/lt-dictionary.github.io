/** What the practice app does with the learner's decks; site/shared/decks/store.ts reads them and adds cards. */
import type { AnswerResult, StoredCard } from '../../shared/decks/cards';
import { type Deck, type Decks, parseDecks, replaceDeck, STORAGE_KEY, withCurrent } from '../../shared/decks/store';
import { gradeOf } from '../practice/result';
import { addDays, after, isDue, middayOf, scheduleOf, studyDay } from '../practice/schedule';
import { today } from '../sentences/progress';

export const DECK_LIMIT = 10;
/** Results kept per card, newest last: the mark `difficult` looks at no more. */
export const RESULTS_KEPT = 3;

export const NEW_PER_DAY = 20;
export const MOST_NEW_PER_DAY = 300;

/** `retired` is given by the learner, `difficult` by the card's results. */
export type Mark = 'retired' | 'difficult' | null;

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

/** A change of one deck, for the stored decks and for the copy of a deck that a session runs over. */
export type DeckEdit = (deck: Deck) => Deck;

export function editDeck(state: Decks, id: string, edit: DeckEdit): Decks {
	const deck = state.decks.find((d) => d.id === id);
	const next = deck && edit(deck);
	return !next || next === deck ? state : replaceDeck(state, next);
}

const holds = (deck: Deck, key: string) => deck.cards.some((card) => card.key === key);
const changing = (key: string, today: string, edit: (card: StoredCard) => StoredCard): DeckEdit => (deck) =>
	holds(deck, key) ? { ...deck, updatedAt: today, cards: deck.cards.map((card) => (card.key === key ? edit(card) : card)) } : deck;

export const removing = (key: string, today: string): DeckEdit => (deck) => (holds(deck, key) ? { ...deck, updatedAt: today, cards: deck.cards.filter((card) => card.key !== key) } : deck);
export const retiring = (key: string, today: string) => changing(key, today, (card) => ({ ...card, retiredAt: today }));
export const returning = (key: string, today: string) => changing(key, today, ({ retiredAt: _, ...card }) => card);
export const erasingResults = (key: string, today: string) => changing(key, today, ({ schedule: _, ...card }) => ({ ...card, results: [] }));

export const removeCard = (state: Decks, id: string, key: string, today: string): Decks => editDeck(state, id, removing(key, today));

/** Whether sessions take the card. */
export const isStudied = (card: Pick<StoredCard, 'retiredAt'>) => card.retiredAt === undefined;

/** The card after a graded answer. A day's later answers move its schedule alone, so that one bad day does not make it difficult. */
function answered(card: StoredCard, result: AnswerResult, now: Date): StoredCard {
	const answeredAt = studyDay(now);
	const last = card.results[card.results.length - 1];
	const results = last?.answeredAt === answeredAt ? card.results : [...card.results, { ...result, answeredAt }].slice(-RESULTS_KEPT);
	return { ...card, results, schedule: after(scheduleOf(card, now), gradeOf(result), now) };
}

export const answering = (key: string, result: AnswerResult, now: Date) => changing(key, today(now), (card) => answered(card, result, now));

/** The first answers of a session kept from before answers were recorded at once, each on the day it was given. */
export const recordingKept = (first: Record<string, AnswerResult>, now: Date): DeckEdit => (deck) => ({
	...deck,
	updatedAt: today(now),
	cards: deck.cards.map((card) => (card.key in first ? answered(card, first[card.key], first[card.key].answeredAt === undefined ? now : middayOf(first[card.key].answeredAt!)) : card))
});

/** Taken out of study by the learner, or difficult by 2 or more bad grades among its last results. */
export function markOf(card: Pick<StoredCard, 'results' | 'retiredAt'>): Mark {
	if (!isStudied(card)) return 'retired';
	const bad = card.results.slice(-RESULTS_KEPT).filter((result) => ['again', 'hard'].indexOf(gradeOf(result)) >= 0);
	return bad.length >= 2 ? 'difficult' : null;
}

export const newPerDay = ({ newPerDay }: Pick<Deck, 'newPerDay'>) => newPerDay ?? NEW_PER_DAY;
export const limitingNew = (limited: boolean): DeckEdit => ({ newLimited: _, ...deck }) => (limited ? { ...deck, newLimited: true } : deck);
export const settingNewPerDay = (count: number): DeckEdit => (deck) => ({ ...deck, newPerDay: count });

/** A card keeps one result for each day it was answered, so its first day is the day of its only one. */
const startedOn = (day: string) => ({ results }: StoredCard) => results.length === 1 && results[0].answeredAt === day;

export type ForToday = { due: StoredCard[]; fresh: StoredCard[] };

/** What a deck asks today of `studied`, those of its cards that sessions take: the due ones and, within its limit, the new ones first in its order. */
export function forToday(deck: Deck, studied: StoredCard[], now: Date): ForToday {
	const due: StoredCard[] = [];
	const fresh: StoredCard[] = [];
	for (const card of studied) {
		const schedule = scheduleOf(card, now);
		if (!schedule) fresh.push(card);
		else if (isDue(schedule, now)) due.push(card);
	}
	const left = deck.newLimited ? Math.max(0, newPerDay(deck) - deck.cards.filter(startedOn(studyDay(now))).length) : fresh.length;
	return { due, fresh: fresh.slice(0, left) };
}

/** The next day after today on which the deck asks for cards, and how many; null when no day does. */
export function nextDay(deck: Deck, studied: StoredCard[], now: Date): { day: string; count: number } | null {
	const tomorrow = addDays(studyDay(now), 1);
	const asked = forToday(deck, studied, now).fresh.length;
	const days: string[] = [];
	let fresh = 0;
	for (const card of studied) {
		const schedule = scheduleOf(card, now);
		if (!schedule) fresh++;
		else if (!isDue(schedule, now)) days.push(schedule.dueAt);
	}
	const held = deck.newLimited ? Math.min(fresh - asked, newPerDay(deck)) : 0;
	for (let i = 0; i < held; i++) days.push(tomorrow);
	if (!days.length) return null;
	const day = days.reduce((first, other) => (other < first ? other : first));
	return { day, count: days.filter((other) => other === day).length };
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

/** How many cards of a deck stand where: `due` today, `later`, `fresh` never answered, `retired` taken out of study. */
export type DeckProgress = { later: number; due: number; fresh: number; retired: number };

export function deckProgress(cards: Pick<StoredCard, 'results' | 'schedule' | 'retiredAt'>[], now: Date): DeckProgress {
	const progress: DeckProgress = { later: 0, due: 0, fresh: 0, retired: 0 };
	for (const card of cards) {
		const schedule = scheduleOf(card, now);
		progress[!isStudied(card) ? 'retired' : !schedule ? 'fresh' : isDue(schedule, now) ? 'due' : 'later']++;
	}
	return progress;
}
