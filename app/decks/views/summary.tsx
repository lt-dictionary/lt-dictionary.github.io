import { useLayoutEffect, useRef } from 'preact/hooks';

import { DECK_LABELS as L } from '../../labels';
import { ankiFile, ankiFileName, saveFile } from '../anki';
import { cryptoRandom, type Session, startSession } from '../session';
import type { Card, Deck } from '../store';
import { CardText } from './card-text';

type Props = { deck: Deck; session: Session; results: Record<string, boolean>; onShow: (session: Session) => void; onBack: () => void };

export function Summary({ deck, session, results, onShow, onBack }: Props) {
	const heading = useRef<HTMLHeadingElement>(null);
	useLayoutEffect(() => heading.current?.focus(), []);
	const byKey: Record<string, Card> = {};
	for (const card of deck.cards) byKey[card.key] = card;
	const cards = session.cards.map((key) => byKey[key]);
	const errors = cards.filter((card) => !results[card.key]);
	return (
		<>
			<h2 tabIndex={-1} ref={heading}>
				{L.finish}
			</h2>
			<p class="score">{`${L.firstTime} ${cards.length - errors.length} ${L.of} ${cards.length}`}</p>
			<ul class="summary">
				{cards.map((card) => (
					<li key={card.key}>
						<CardText card={card} />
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
