import { useMemo, useState } from 'preact/hooks';

import { FIELD } from '../../../shared/controls';
import type { Deck } from '../../../shared/decks/store';
import { DECK, FLASHCARDS, PLAY, SHUFFLED, WRITE } from '../../../shared/icons';
import { DECK_LABELS as L } from '../../labels';
import type { Mode, Order, Session } from '../../practice/session';
import { Button } from '../../ui/button';
import { Choice } from '../../ui/choice';
import { Radios } from '../../ui/radios';
import { sessions } from '../page';
import { type DeckEdit, editDeck, limitingNew, MOST_NEW_PER_DAY, newPerDay, settingNewPerDay } from '../store';
import type { Act } from './deck-cards';
import { studiedCards, Today } from './today';

type Props = { deck: Deck; act: Act; onShow: (session: Session) => void };

/** The session block of a deck's page: the unfinished session to resume, and the mode, the order and the new cards of a new one. */
export function SessionBlock({ deck, act, onShow }: Props) {
	// Each redraw from storage brings a new deck object: another tab may have finished or ended the session.
	const unfinished = useMemo(
		() =>
			sessions.load(
				deck.id,
				deck.cards.map((card) => card.key)
			),
		[deck]
	);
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
			{!studiedCards(deck).length ? (
				<p>{L.allRetired}</p>
			) : (
				<form class="settings" noValidate onSubmit={(event) => event.preventDefault()}>
					<Radios name="mode" legend={L.mode} options={L.modes} icons={{ own: WRITE, flashcards: FLASHCARDS }} chosen={mode} onChoose={setMode} />
					<Radios name="order" legend={L.order} options={L.orders} icons={{ shuffled: SHUFFLED, deck: DECK }} chosen={order} onChoose={setOrder} />
					<NewCards deck={deck} onEdit={(edit) => act((state) => editDeck(state, deck.id, edit))} />
					<Today deck={deck} mode={mode} order={order} unfinished={unfinished !== null} onShow={onShow} />
				</form>
			)}
		</>
	);
}

/** How many new cards a day gives. A number is taken once the field is left, not while it is typed. */
function NewCards({ deck, onEdit }: { deck: Deck; onEdit: (edit: DeckEdit) => void }) {
	return (
		<fieldset>
			<legend>{L.newCards}</legend>
			<Choice type="checkbox" name="all-new" checked={!deck.newLimited} onChange={(event) => onEdit(limitingNew(!event.currentTarget.checked))}>
				{L.allNew}
			</Choice>
			<label class="new-per-day">
				{L.newPerDay}{' '}
				<input
					type="number"
					name="new-per-day"
					class={FIELD}
					min={0}
					max={MOST_NEW_PER_DAY}
					value={newPerDay(deck)}
					disabled={!deck.newLimited}
					onChange={(event) => {
						const field = event.currentTarget;
						const count = Number(field.value);
						if (/^\d+$/.test(field.value) && count <= MOST_NEW_PER_DAY) onEdit(settingNewPerDay(count));
						else field.value = String(newPerDay(deck));
					}}
				/>
			</label>
		</fieldset>
	);
}
