import { useLayoutEffect, useRef } from 'preact/hooks';

import type { StoredCard } from '../../../shared/decks/cards';
import type { Deck } from '../../../shared/decks/store';
import { PLAY } from '../../../shared/icons';
import { DECK_LABELS as L } from '../../labels';
import { passed } from '../../practice/result';
import { cryptoRandom, type Session, startSession } from '../../practice/session';
import { ankiFile, ankiFileName } from '../anki';
import { openCard } from '../cards';
import { saveFile } from '../files';
import { Button } from '../../ui/button';
import { CardText } from './card-text';

type Props = { deck: Deck; session: Session; onShow: (session: Session) => void; onBack: () => void };

export function Summary({ deck, session, onShow, onBack }: Props) {
	const heading = useRef<HTMLHeadingElement>(null);
	useLayoutEffect(() => heading.current?.focus(), []);
	const byKey: Record<string, StoredCard> = {};
	for (const card of deck.cards) byKey[card.key] = card;
	const cards = session.cards.map((key) => byKey[key]);
	const errors = cards.filter((card) => !passed(session.first[card.key]));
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
						{` — ${L.attempts} ${session.attempts[card.key]}`}
					</li>
				))}
			</ul>
			<p class="actions">
				<Button
					kind="filled"
					icon={PLAY}
					onClick={() =>
						onShow(
							startSession(
								deck.id,
								deck.cards.map((card) => card.key),
								session.cards,
								session.mode,
								session.order,
								cryptoRandom
							)
						)
					}
				>
					{L.startAgain}
				</Button>
				{errors.length ? ' ' : null}
				{errors.length ? (
					<Button kind="outlined" onClick={() => saveFile(ankiFileName(deck.name), ankiFile(deck.name, errors))}>
						{L.exportErrors}
					</Button>
				) : null}
			</p>
			<p class="actions">
				<Button kind="outlined" onClick={onBack}>
					{L.backToDeck}
				</Button>
			</p>
		</>
	);
}
