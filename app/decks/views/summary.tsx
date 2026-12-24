import { useLayoutEffect, useRef } from 'preact/hooks';

import type { StoredCard } from '../../../shared/decks/cards';
import type { Deck } from '../../../shared/decks/store';
import { DECK_LABELS as L } from '../../labels';
import { passed } from '../../practice/result';
import { cryptoRandom, type Session, startSession } from '../../practice/session';
import { ankiFile, ankiFileName, saveFile } from '../anki';
import { openCard } from '../cards';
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
				<button
					type="button"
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
				</button>
				{errors.length ? ' ' : null}
				{errors.length ? (
					<button type="button" onClick={() => saveFile(ankiFileName(deck.name), ankiFile(deck.name, errors))}>
						{L.exportErrors}
					</button>
				) : null}
			</p>
			<p class="actions">
				<button type="button" onClick={onBack}>
					{L.backToDeck}
				</button>
			</p>
		</>
	);
}
