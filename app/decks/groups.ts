import type { StoredCard } from '../../shared/decks/cards';
import { asTypedCard, type TypedCard } from '../../shared/decks/word-form';
import type { OpenCard } from '../practice/exercise';
import { openCard } from './cards';

/** `typed`: the card again when it is a form answered by typing, whose words can change. */
export type ListedCard = { card: StoredCard; open: OpenCard; typed: TypedCard | null };
export type Group = { entry: string; heading: string; cards: ListedCard[] };

/** The cards of a group whose words can change. */
export const typedCards = (group: Group): TypedCard[] => group.cards.map(({ typed }) => typed).filter((card): card is TypedCard => card !== null);

/** The deck's cards by the word they come from, in the order of each word's first card, and those the page cannot show. */
export function groupsOf(cards: StoredCard[]): { groups: Group[]; unknown: StoredCard[] } {
	const groups = new Map<string, Group>();
	const unknown: StoredCard[] = [];
	for (const card of cards) {
		const open = openCard(card);
		if (!open) {
			unknown.push(card);
			continue;
		}
		let group = groups.get(open.row.group);
		if (!group) {
			group = { entry: open.row.group, heading: open.row.heading, cards: [] };
			groups.set(open.row.group, group);
		}
		group.cards.push({ card, open, typed: asTypedCard(card) });
	}
	return { groups: [...groups.values()], unknown };
}

/** An id from any text, distinct for distinct texts: each character outside [A-Za-z0-9] becomes `_` and its code. */
export const idOf = (prefix: string, text: string) => `${prefix}-${text.replace(/[^A-Za-z0-9]/g, (c) => `_${c.charCodeAt(0).toString(16)}`)}`;
