/** Joins the decks of a file with those of the browser. Nothing either side holds is deleted. */
import type { AnswerResult, Schedule, StoredCard } from '../../shared/decks/cards';
import { CARD_LIMIT, type Deck, type Decks, replaceDeck, withCurrent } from '../../shared/decks/store';
import { scheduleOf } from '../practice/schedule';
import { today } from '../sentences/progress';
import { DECK_LIMIT, RESULTS_KEPT } from './store';

/** Sorted as text: a card never answered, one answered on a day that was not kept, then the days. */
const lastDay = ({ results }: StoredCard) => (results.length ? (results[results.length - 1].answeredAt ?? '0') : '');

const orderOf = ({ step, dueAt, interval, ease }: Schedule) => [step ? 0 : 1, dueAt, interval, ease];

/** Whether the file's schedule of a card stays. On one day the earlier showing does, on whichever side it is, so that two devices end alike. */
function takesTheirs(mine: StoredCard, theirs: StoredCard, now: Date): boolean {
	if (lastDay(mine) !== lastDay(theirs)) return lastDay(theirs) > lastDay(mine);
	const [ours, other] = [scheduleOf(mine, now), scheduleOf(theirs, now)];
	if (!ours || !other) return !ours && !!other;
	const [a, b] = [orderOf(ours), orderOf(other)];
	const first = a.findIndex((part, i) => part !== b[i]);
	return first >= 0 && b[first] < a[first];
}

function joinResults(stays: AnswerResult[], other: AnswerResult[]): AnswerResult[] {
	const byDay = new Map<string, AnswerResult>();
	for (const result of [...other, ...stays]) if (result.answeredAt !== undefined) byDay.set(result.answeredAt, result);
	const dated = [...byDay.keys()].sort().map((day) => byDay.get(day)!);
	return [...stays.filter((result) => result.answeredAt === undefined), ...dated].slice(-RESULTS_KEPT);
}

/** The browser's own object when the file has nothing for the card. */
export function joinCard(mine: StoredCard, theirs: StoredCard, now: Date): StoredCard {
	const fromFile = takesTheirs(mine, theirs, now);
	const [stays, other] = fromFile ? [theirs, mine] : [mine, theirs];
	const results = joinResults(stays.results, other.results);
	const retiredAt = mine.retiredAt ?? theirs.retiredAt;
	if (!fromFile && retiredAt === mine.retiredAt && results.length === mine.results.length && results.every((result, i) => result === mine.results[i])) return mine;
	const { schedule: _, ...card } = mine;
	// Also when that side had none stored: computed later from the joined results, it would be another one.
	const schedule = scheduleOf(stays, now);
	return { ...card, results, ...(schedule && { schedule }), ...(retiredAt !== undefined && { retiredAt }) };
}

function joinDeck(mine: Deck, theirs: Deck, now: Date): { deck: Deck; added: number; updated: number } {
	const cards = mine.cards.slice();
	const places = new Map(cards.map((card, i): [string, number] => [card.key, i]));
	const updated = new Set<string>();
	for (const card of theirs.cards) {
		const place = places.get(card.key);
		if (place === undefined) {
			places.set(card.key, cards.push(card) - 1);
			continue;
		}
		const joined = joinCard(cards[place], card, now);
		if (joined !== cards[place] && place < mine.cards.length) updated.add(card.key);
		cards[place] = joined;
	}
	return { deck: { ...mine, cards }, added: cards.length - mine.cards.length, updated: updated.size };
}

/** What loading does to a deck of the file. `loaded` is false for a new deck that is not chosen or finds no place. */
export type DeckOutcome = { id: string; name: string } & ({ kind: 'new'; cards: number; loaded: boolean } | { kind: 'joined'; added: number; updated: number } | { kind: 'same' } | { kind: 'too large' });

/** `places`: how many decks the browser can still take. */
export type Joined = { state: Decks; decks: DeckOutcome[]; places: number };

const holds = (state: Decks, id: string) => state.decks.some((deck) => deck.id === id);

/** The new decks that find a place, the latest updated first. */
function fitting(state: Decks, file: Decks, places: number): string[] {
	const fresh = file.decks.filter(({ id, cards }) => !holds(state, id) && cards.length <= CARD_LIMIT);
	return fresh
		.sort((a, b) => (a.updatedAt === b.updatedAt ? 0 : a.updatedAt > b.updatedAt ? -1 : 1))
		.slice(0, places)
		.map(({ id }) => id);
}

/** The decks after loading `file`, with those of its new decks that `chosen` names, or as many as fit. */
export function joining(state: Decks, file: Decks, now: Date, chosen?: string[]): Joined {
	const places = Math.max(0, DECK_LIMIT - state.decks.length);
	const wanted = chosen ?? fitting(state, file, places);
	let next = state;
	const decks = file.decks.map((theirs): DeckOutcome => {
		const mine = next.decks.find(({ id }) => id === theirs.id);
		const { deck, added, updated } = joinDeck(mine ?? { ...theirs, cards: [] }, theirs, now);
		const { id, name } = deck;
		if (added && deck.cards.length > CARD_LIMIT) return { id, name, kind: 'too large' };
		if (!mine) {
			const loaded = wanted.indexOf(id) >= 0 && next.decks.length < DECK_LIMIT;
			if (loaded) next = { ...next, decks: [...next.decks, deck] };
			return { id, name, kind: 'new', cards: deck.cards.length, loaded };
		}
		if (!added && !updated) return { id, name, kind: 'same' };
		next = replaceDeck(next, { ...deck, updatedAt: today(now) });
		return { id, name, kind: 'joined', added, updated };
	});
	return { state: next === state ? state : withCurrent({ ...next, current: state.current ?? file.current }), decks, places };
}

/** Whether the file has anything the browser does not, loaded or not. */
export const bringsAnything = ({ decks }: Joined) => decks.some(({ kind }) => kind !== 'same');
