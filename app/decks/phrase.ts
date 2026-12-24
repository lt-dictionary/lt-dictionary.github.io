/**
 * The words of a noun's cards on the deck page: read from the cards themselves, and rebuilt into new
 * cards from the cells of the words' entry pages.
 */
import type { StoredCard } from '../../shared/decks/cards';
import type { Decks } from '../../shared/decks/store';
import { cardKey, type Forms, type Part, type TypedCard, typedCard, type WordFormParams } from '../../shared/decks/word-form';

/** A word of a phrase card: its entry and its nominative as the card's base form writes it, in the noun's gender. */
export type Word = { entry: string; shown: string };
/** A word entry's cells by cell key, each with every stressed form; undefined for a word not loaded. */
export type CellsOf = (entry: string) => Record<string, string[]> | undefined;

export const MAX_ADJECTIVES = 3;

export const isPronoun = (entry: string) => entry.indexOf('pronoun/') === 0;
export const isVocative = (card: TypedCard) => /\.vocative$/.test(card.params.cell);
const tokens = (text: string) => text.split(' ');

/**
 * The card's words, pronoun first, or null for a card the page cannot rebuild: one without a
 * gender, outside a noun's declension, or whose base form does not have one word per part (a noun
 * whose base form has a space).
 */
export function cardWords(card: TypedCard): Word[] | null {
	const { entry: noun, cell, baseForm, forms, gender } = card.params;
	if (!gender || noun.indexOf('noun/') !== 0 || cell.indexOf('declension.') !== 0) return null;
	const words = tokens(baseForm);
	const parts = card.params.parts ?? [{ entry: noun, forms }];
	if (words.length !== parts.length || parts[parts.length - 1].entry !== noun) return null;
	return parts.slice(0, -1).map((part, i) => ({ entry: part.entry, shown: words[i] }));
}

const entriesOf = (words: Word[], vocative: boolean) => words.filter((word) => !(vocative && isPronoun(word.entry))).map((word) => word.entry);

/**
 * The words every card of a noun holds, or null when they differ or a card cannot be rebuilt. A
 * vocative card holds no pronoun, so it is compared without the others' pronoun; the words come
 * from a card that is not vocative, when there is one, so that the pronoun is among them.
 */
export function commonWords(cards: TypedCard[]): Word[] | null {
	const all = cards.map(cardWords);
	if (all.some((words) => !words)) return null;
	const at = Math.max(0, cards.findIndex((card) => !isVocative(card)));
	const common = all[at]!;
	for (let i = 0; i < cards.length; i++) {
		const vocative = isVocative(cards[i]);
		if (entriesOf(all[i]!, vocative).join('+') !== entriesOf(common, vocative).join('+')) return null;
	}
	return common;
}

/** A noun cell `declension.<number>.<case>` is matched by a word cell `declension.<gender>.<number>.<case>`, as on the website. */
const wordCell = (nounCell: string, gender: string) => nounCell.replace(/^declension\./, `declension.${gender}.`);

function combinations(words: string[][]): string[] {
	let joined = [''];
	for (const forms of words) {
		const next: string[] = [];
		for (const start of joined) for (const form of forms) next.push(start ? `${start} ${form}` : form);
		joined = next;
	}
	return joined;
}

/** The key the card would have with these words, pronoun left out of a vocative card. */
export const keyWith = (card: TypedCard, entries: string[]) =>
	cardKey(card.params.entry, card.params.cell) + entries.filter((entry) => !(isVocative(card) && isPronoun(entry))).map((entry) => `+${entry}`).join('');

/**
 * The card with these word entries in phrase order, pronoun first: the card itself when its key
 * stays, else a new card at no results and the same `addedAt`, or null when a word has no form for
 * the card's cell or is not loaded. A word the card holds keeps its forms; a new one's are read
 * from `cellsOf`, its shown form from the nominative singular, or plural when `plural` (for a
 * plural-only noun, as the website writes its base form).
 */
export function rebuild(card: TypedCard, entries: string[], cellsOf: CellsOf, plural: boolean): TypedCard | null {
	const held = cardWords(card);
	if (!held) return null;
	if (keyWith(card, entries) === card.key) return card;
	const { entry: nounEntry, cell, baseForm, label, gender, parts: heldParts } = card.params;
	const words = tokens(baseForm);
	const noun = heldParts ? heldParts[heldParts.length - 1] : { entry: nounEntry, forms: card.params.forms };
	const nominative = `declension.${gender}.${plural ? 'plural' : 'singular'}.nominative`;
	const parts: Part[] = [];
	const shown: string[] = [];
	for (const entry of entries) {
		if (isVocative(card) && isPronoun(entry)) continue;
		const at = held.findIndex((word) => word.entry === entry);
		if (at >= 0) {
			parts.push({ entry, forms: heldParts![at].forms.slice() });
			shown.push(held[at].shown);
			continue;
		}
		const cells = cellsOf(entry);
		const forms = cells && cells[wordCell(cell, gender!)];
		const base = cells && cells[nominative];
		if (!forms || !forms.length || !base || !base.length) return null;
		parts.push({ entry, forms: forms.slice() });
		shown.push(base[0]);
	}
	// Each word has a form, checked above, so the combinations hold at least one.
	const forms = combinations([...parts.map((part) => part.forms), noun.forms.slice()]) as unknown as Forms;
	const fresh: WordFormParams = { entry: nounEntry, cell, baseForm: [...shown, words[words.length - 1]].join(' '), label, forms, gender };
	if (parts.length) fresh.parts = [...parts, { entry: noun.entry, forms: noun.forms.slice() }];
	return { ...typedCard(fresh), addedAt: card.addedAt, results: [] };
}

export type Loss = { word: Word; cards: number };
export type Join = { entries: string[]; lost: Loss[]; gone: number };

/**
 * One set of words for every card of a noun: the pronoun of the first card that has one, then the
 * adjectives and participles in the cards' order, each once, the first `MAX_ADJECTIVES`. `lost`
 * names each word a card would drop with the number of cards that drop it; `gone` counts the cards
 * that would fall together with an earlier one.
 */
export function joinWords(cards: TypedCard[]): Join {
	const all = cards.map((card) => cardWords(card) ?? []);
	let pronoun: string | undefined;
	const others: string[] = [];
	for (const words of all)
		for (const word of words) {
			if (isPronoun(word.entry)) pronoun = pronoun ?? word.entry;
			else if (others.indexOf(word.entry) < 0) others.push(word.entry);
		}
	const entries = (pronoun ? [pronoun] : []).concat(others.slice(0, MAX_ADJECTIVES));
	const lost: Loss[] = [];
	for (const words of all)
		for (const word of words) {
			if (entries.indexOf(word.entry) >= 0) continue;
			const found = lost.filter((loss) => loss.word.entry === word.entry)[0];
			if (found) found.cards++;
			else lost.push({ word, cards: 1 });
		}
	const keys = cards.map((card) => keyWith(card, entries));
	return { entries, lost, gone: keys.filter((key, i) => keys.indexOf(key) < i).length };
}

/**
 * The deck's cards with each card of `rebuilt` (by its old key) in its place. A rebuilt card whose
 * key another card already has: with `dropRepeated` the later of the two goes, else null.
 */
export function replaceCards(cards: StoredCard[], rebuilt: Map<string, TypedCard>, dropRepeated: boolean): StoredCard[] | null {
	const result: StoredCard[] = [];
	const keys = new Set<string>();
	for (const card of cards) {
		const next = rebuilt.get(card.key) ?? card;
		if (keys.has(next.key)) {
			if (!dropRepeated) return null;
			continue;
		}
		keys.add(next.key);
		result.push(next);
	}
	return result;
}

export function setCards(state: Decks, id: string, cards: StoredCard[], today: string): Decks {
	return { ...state, decks: state.decks.map((deck) => (deck.id === id ? { ...deck, updatedAt: today, cards } : deck)) };
}
