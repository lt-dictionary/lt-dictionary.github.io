import { useMemo, useState } from 'preact/hooks';

import type { Deck } from '../../../shared/decks/store';
import { DECK_LABELS as L } from '../../labels';
import { cryptoRandom, type Mode, type Order, type Session, startSession } from '../../practice/session';
import { openCard } from '../cards';
import { sessions } from '../page';
import { Icon, type IconName } from './icon';

function Radios<T extends string>({ name, legend, options, icons, chosen, onChoose }: { name: string; legend: string; options: Record<T, string>; icons?: Record<T, IconName>; chosen: T; onChoose: (value: T) => void }) {
	return (
		<fieldset>
			<legend>{legend}</legend>
			{(Object.keys(options) as T[]).map((value) => (
				<label key={value}>
					<input type="radio" name={name} value={value} checked={value === chosen} onChange={() => onChoose(value)} /> {icons ? <Icon name={icons[value]} /> : null}
					{options[value]}
				</label>
			))}
		</fieldset>
	);
}

/** The session block of a deck's page: the unfinished session to resume, the mode and the order of a session over every card the page can show. */
export function SessionBlock({ deck, onShow }: { deck: Deck; onShow: (session: Session) => void }) {
	const keys = deck.cards.map((card) => card.key);
	// Each redraw from storage brings a new deck object: another tab may have finished or ended the session.
	const unfinished = useMemo(() => sessions.load(deck.id, keys), [deck]);
	const [mode, setMode] = useState<Mode>('own');
	const [order, setOrder] = useState<Order>('shuffled');
	return (
		<>
			{unfinished ? (
				<div class="unfinished">
					<p>{`${L.unfinished} ${L.remaining} ${unfinished.queue.length} ${L.of} ${unfinished.cards.length}.`}</p>
					<p class="actions">
						<button type="button" onClick={() => onShow(unfinished)}>
							{L.resume}
						</button>
					</p>
				</div>
			) : null}
			<form
				class="settings"
				noValidate
				onSubmit={(event) => {
					event.preventDefault();
					const known = deck.cards.filter(openCard).map((card) => card.key);
					onShow(startSession(deck.id, keys, known, mode, order, cryptoRandom));
				}}
			>
				<Radios name="mode" legend={L.mode} options={L.modes} icons={{ own: 'write', flashcards: 'flashcards' }} chosen={mode} onChoose={setMode} />
				<Radios name="order" legend={L.order} options={L.orders} icons={{ shuffled: 'shuffled', deck: 'deck' }} chosen={order} onChoose={setOrder} />
				<button type="submit">{unfinished ? L.startAgain : L.start}</button>
			</form>
		</>
	);
}
