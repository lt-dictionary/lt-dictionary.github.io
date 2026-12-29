import type { Deck } from '../../../shared/decks/store';
import { DECK_LABELS as L } from '../../labels';
import { ProgressBar } from '../../ui/progress-bar';
import { deckProgress } from '../store';

/** What of a deck is still to be done today; nothing for a deck without cards. */
export function DeckProgress({ deck }: { deck: Deck }) {
	if (!deck.cards.length) return null;
	const progress = deckProgress(deck.cards, new Date());
	const kinds = (['later', 'due', 'fresh', 'retired'] as const).filter((kind) => kind !== 'retired' || progress.retired);
	return (
		<div class="progress deck-progress" role="group" aria-label={L.deckProgressName}>
			<ProgressBar parts={kinds.map((kind) => ({ kind, text: L.deckProgress[kind], count: progress[kind] }))} />
		</div>
	);
}
