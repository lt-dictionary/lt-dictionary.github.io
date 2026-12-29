/** The learner's decks as a file of their own: the stored text with the day it was saved. */
import type { Schedule, StoredCard } from '../../shared/decks/cards';
import { type Deck, type Decks, parseDecks } from '../../shared/decks/store';
import { LEAST_EASE, LONGEST_INTERVAL } from '../practice/schedule';
import { MOST_NEW_PER_DAY } from './store';

export type DeckFile = { decks: Decks; savedAt?: string };

export const deckFileName = (savedAt: string) => `kalades-${savedAt}.json`;

export const writeDeckFile = ({ version, current, decks }: Decks, savedAt: string) => JSON.stringify({ version, savedAt, current, decks });

const within = (value: number, least: number, most: number) => value >= least && value <= most;

/** The day read back: some browsers take `2026-02-30` for 2 March. */
export function isDay(value: unknown): boolean {
	if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const time = Date.parse(value);
	return !isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

const isTime = (value: string) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(value) && !isNaN(Date.parse(value));

const soundSchedule = ({ step, interval, ease, dueAt }: Schedule) =>
	(step ? isTime(dueAt) : isDay(dueAt)) && interval % 1 === 0 && within(interval, 0, LONGEST_INTERVAL) && ease >= LEAST_EASE;

const soundCard = ({ addedAt, retiredAt, results, schedule }: StoredCard) =>
	isDay(addedAt) &&
	(retiredAt === undefined || isDay(retiredAt)) &&
	results.every(({ revealed, answeredAt }) => within(revealed, 0, 1) && (answeredAt === undefined || isDay(answeredAt))) &&
	(schedule === undefined || soundSchedule(schedule));

/** A deck's id becomes part of an address, an element id and a storage key. */
const soundDeck = ({ id, updatedAt, newPerDay, cards }: Deck) =>
	/^[a-z0-9]+$/.test(id) && isDay(updatedAt) && (newPerDay === undefined || (newPerDay % 1 === 0 && within(newPerDay, 0, MOST_NEW_PER_DAY))) && cards.every(soundCard);

/**
 * Checked more strictly than the storage, which only the app writes: a date that is none would be stored
 * and then stop the deck pages each time they are opened.
 */
export function readDeckFile(text: string): DeckFile | 'newer' | 'unreadable' {
	const decks = parseDecks(text);
	if (typeof decks === 'string') return decks;
	const { savedAt } = JSON.parse(text) as { savedAt?: string };
	return (savedAt === undefined || isDay(savedAt)) && decks.decks.every(soundDeck) ? { decks, savedAt } : 'unreadable';
}
