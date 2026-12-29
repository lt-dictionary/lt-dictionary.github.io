import { useLayoutEffect, useRef } from 'preact/hooks';

import type { StoredCard } from '../../../shared/decks/cards';
import type { Deck } from '../../../shared/decks/store';
import { DECK_LABELS as L } from '../../labels';
import type { Session } from '../../practice/session';
import { ankiFile, ankiFileName } from '../anki';
import { openCard } from '../cards';
import { saveFile } from '../files';
import { Button } from '../../ui/button';
import { CardText, Due } from './card-text';
import { Today } from './today';

type Props = { deck: Deck; session: Session; onShow: (session: Session) => void; onBack: () => void };

export function Summary({ deck, session, onShow, onBack }: Props) {
	const heading = useRef<HTMLHeadingElement>(null);
	useLayoutEffect(() => heading.current?.focus(), []);
	const byKey: Record<string, StoredCard> = {};
	for (const card of deck.cards) byKey[card.key] = card;
	const cards = session.cards.map((key) => byKey[key]);
	const errors = cards.filter((card) => session.firstGrades[card.key] === 'again');
	return (
		<>
			<h2 tabIndex={-1} ref={heading}>
				{L.finish}
			</h2>
			<p class="score">{`${L.firstTime} ${cards.length - errors.length} ${L.of} ${cards.length}`}</p>
			<ul class="summary">
				{cards.map((card) => (
					<li key={card.key}>
						<CardText card={openCard(card)!} />
						{' — '}
						<Due card={card} />
					</li>
				))}
			</ul>
			<Today deck={deck} mode={session.mode} order={session.order} onShow={onShow} />
			{errors.length ? (
				<p class="actions">
					<Button kind="outlined" onClick={() => saveFile(ankiFileName(deck.name), ankiFile(deck.name, errors))}>
						{L.exportErrors}
					</Button>
				</p>
			) : null}
			<p class="actions">
				<Button kind="outlined" onClick={onBack}>
					{L.backToDeck}
				</Button>
			</p>
		</>
	);
}
