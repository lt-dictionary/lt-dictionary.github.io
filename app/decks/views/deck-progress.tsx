import type { Deck } from '../../../shared/decks/store';
import { DECK_LABELS as L } from '../../labels';
import { ProgressBar } from '../../ui/progress-bar';
import { sessions } from '../page';
import { deckProgress, withResults } from '../store';

/** How much of a deck is learned, with the answers of its unfinished session, which the deck itself does not hold yet; nothing for a deck without cards. */
export function DeckProgress({ deck }: { deck: Deck }) {
	if (!deck.cards.length) return null;
	const unfinished = sessions.load(
		deck.id,
		deck.cards.map((card) => card.key)
	);
	const progress = deckProgress(unfinished ? withResults(deck.cards, unfinished.first) : deck.cards);
	return (
		<div class="progress deck-progress" role="group" aria-label={L.deckProgressName}>
			<ProgressBar parts={(['learned', 'learning', 'difficult', 'unseen'] as const).map((kind) => ({ kind, text: L.deckProgress[kind], count: progress[kind] }))} />
		</div>
	);
}
