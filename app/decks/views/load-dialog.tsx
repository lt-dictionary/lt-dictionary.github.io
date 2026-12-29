import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';

import { CLOSE, UPLOAD } from '../../../shared/icons';
import { DECK_LABELS as L, outcomeText, placesText } from '../../labels';
import { Button } from '../../ui/button';
import { Choice } from '../../ui/choice';
import { Dialog } from '../../ui/dialog';
import type { DeckFile } from '../file';
import { type DeckOutcome, type Joined, joining } from '../join';
import type { Act } from './deck-cards';

/** Loads what the learner agreed to in the window. Null when the browser could not store it, which the page has then said. */
export function loadChosen(act: Act, file: DeckFile, chosen: string[], expected: Joined): 'all' | 'not all' | null {
	let outcomes: DeckOutcome[] = [];
	const stored = act((decks) => {
		const joined = joining(decks, file.decks, new Date(), chosen);
		outcomes = joined.decks;
		return joined.state;
	});
	if (!stored) return null;
	// Another tab may have taken the place since the window opened.
	const leftOut = outcomes.some((deck, i) => (deck.kind === 'new' ? !deck.loaded && chosen.indexOf(deck.id) >= 0 : deck.kind === 'too large' && expected.decks[i].kind !== 'too large'));
	return leftOut ? 'not all' : 'all';
}

type Props = {
	title: string;
	/** The id of the button that opened the window. */
	opener: string;
	joined: Joined;
	onLoad: (chosen: string[]) => void;
	/** Goes on without loading. Left out where that is the same as cancelling. */
	onSkip?: () => void;
	onCancel: () => void;
	/** What the page says of the file, above the decks. */
	children: ComponentChildren;
};

/** Says what loading a file does to each deck, and asks before doing it. */
export function LoadDialog({ title, opener, joined, onLoad, onSkip, onCancel, children }: Props) {
	const { decks, places } = joined;
	const [chosen, setChosen] = useState(() => decks.filter((deck) => deck.kind === 'new' && deck.loaded).map(({ id }) => id));
	const crowded = decks.filter(({ kind }) => kind === 'new').length > places;
	const loadable = decks.some(({ kind }) => kind === 'joined') || (places > 0 && decks.some(({ kind }) => kind === 'new'));
	const choose = (id: string, checked: boolean) => setChosen(checked ? [...chosen, id] : chosen.filter((other) => other !== id));

	const line = (deck: DeckOutcome) => (
		<>
			<strong>{deck.name}</strong>: {outcomeText(deck)}
		</>
	);
	return (
		<Dialog
			title={title}
			opener={opener}
			onCancel={onCancel}
			buttons={
				<>
					{loadable ? (
						<Button kind="filled" icon={UPLOAD} disabled={!chosen.length && !decks.some(({ kind }) => kind === 'joined')} onClick={() => onLoad(chosen)}>
							{L.file.confirm}
						</Button>
					) : null}
					{onSkip ? (
						<Button kind="outlined" onClick={onSkip}>
							{L.copies.skip}
						</Button>
					) : null}
					<Button kind="outlined" icon={CLOSE} onClick={onCancel}>
						{loadable || onSkip ? L.cancel : L.file.close}
					</Button>
				</>
			}
		>
			{children}
			{crowded ? <p>{placesText(places)}</p> : null}
			<ul class="file-decks">
				{decks.map((deck, i) => (
					<li key={i}>
						{deck.kind === 'new' && crowded && places ? (
							<Choice type="checkbox" checked={chosen.indexOf(deck.id) >= 0} disabled={chosen.indexOf(deck.id) < 0 && chosen.length >= places} onChange={(event) => choose(deck.id, event.currentTarget.checked)}>
								{line(deck)}
							</Choice>
						) : (
							line(deck)
						)}
					</li>
				))}
			</ul>
		</Dialog>
	);
}
