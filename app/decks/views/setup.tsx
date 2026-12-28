import { useMemo, useState } from 'preact/hooks';

import type { Deck } from '../../../shared/decks/store';
import { DECK_LABELS as L } from '../../labels';
import { cryptoRandom, type Mode, type Order, type Session, startSession } from '../../practice/session';
import { openCard } from '../cards';
import { sessions } from '../page';
import { isStudied } from '../store';
import { DECK, FLASHCARDS, PLAY, SHUFFLED, WRITE } from '../../../shared/icons';
import { Button } from '../../ui/button';
import { Radios } from '../../ui/radios';

/** The session block of a deck's page: the unfinished session to resume, the mode and the order of a session over every card the page can show, but those the learner took out of study. */
export function SessionBlock({ deck, onShow }: { deck: Deck; onShow: (session: Session) => void }) {
	const keys = deck.cards.map((card) => card.key);
	// Each redraw from storage brings a new deck object: another tab may have finished or ended the session.
	const unfinished = useMemo(() => sessions.load(deck.id, keys), [deck]);
	const studied = deck.cards.filter((card) => openCard(card) && isStudied(card)).map((card) => card.key);
	const [mode, setMode] = useState<Mode>('own');
	const [order, setOrder] = useState<Order>('shuffled');
	return (
		<>
			{unfinished ? (
				<div class="unfinished">
					<p>{`${L.unfinished} ${L.remaining} ${unfinished.queue.length} ${L.of} ${unfinished.cards.length}.`}</p>
					<p class="actions">
						<Button kind="outlined" icon={PLAY} onClick={() => onShow(unfinished)}>
							{L.resume}
						</Button>
					</p>
				</div>
			) : null}
			{!studied.length ? (
				<p>{L.allRetired}</p>
			) : (
				<form
					class="settings"
					noValidate
					onSubmit={(event) => {
						event.preventDefault();
						onShow(startSession(deck.id, keys, studied, mode, order, cryptoRandom));
					}}
				>
					<Radios name="mode" legend={L.mode} options={L.modes} icons={{ own: WRITE, flashcards: FLASHCARDS }} chosen={mode} onChoose={setMode} />
					<Radios name="order" legend={L.order} options={L.orders} icons={{ shuffled: SHUFFLED, deck: DECK }} chosen={order} onChoose={setOrder} />
					<Button type="submit" icon={PLAY} kind={unfinished ? 'outlined' : 'filled'}>
						{unfinished ? L.startAgain : L.start}
					</Button>
				</form>
			)}
		</>
	);
}
