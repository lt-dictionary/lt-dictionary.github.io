import type { Card } from './store';

export type Group = { entry: string; heading: string; cards: Card[] };

/** A phrase card's base form ends with the noun's, one word per part, as the website builds it. */
export const headingOf = (card: Card) => (card.parts ? card.baseForm.split(' ').pop()! : card.baseForm);

/** The deck's cards by the entry they come from, in the order of each entry's first card. */
export function groupsOf(cards: Card[]): Group[] {
	const groups: Group[] = [];
	const byEntry = new Map<string, Group>();
	for (const card of cards) {
		let group = byEntry.get(card.entry);
		if (!group) {
			group = { entry: card.entry, heading: headingOf(card), cards: [] };
			byEntry.set(card.entry, group);
			groups.push(group);
		}
		group.cards.push(card);
	}
	return groups;
}

/** An id from any text, distinct for distinct texts: each character outside [A-Za-z0-9] becomes `_` and its code. */
export const idOf = (prefix: string, text: string) => `${prefix}-${text.replace(/[^A-Za-z0-9]/g, (c) => `_${c.charCodeAt(0).toString(16)}`)}`;
