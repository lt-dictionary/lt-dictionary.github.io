import { useLayoutEffect, useState } from 'preact/hooks';

import { type Deck, type Decks, defaultDeckName } from '../../../shared/decks/store';
import { ADD, CLOSE } from '../../../shared/icons';
import { deckHref } from '../../routes';
import { today } from '../../sentences/progress';
import { cardCount, DECK_LABELS as L, willDelete } from '../../labels';
import { copying, watchCopying } from '../copying';
import type { Keeping } from '../keeping';
import { createDeck, deckDroppedByNew, randomId } from '../store';
import { Button } from '../../ui/button';
import type { Act } from './deck-cards';
import { DeckProgress } from './deck-progress';
import { DeckCopies } from './deck-copies';
import { DeckFiles } from './deck-files';
import { KeepingNote } from './keeping';
import { DeckHead, type Editing, Updated } from './deck-head';

type ListProps = { state: Decks; act: Act; focus: (id: string) => void; keeping: Keeping; onKept: () => void; say: (text: string) => void };

function useCopying() {
	const [state, setState] = useState(copying);
	// A block the list was drawn without would push the page down, so it waits for the next drawing.
	useLayoutEffect(() => watchCopying((next) => setState((shown) => (shown.kind === 'unavailable' ? shown : next))), []);
	return state;
}

export function DeckList({ state, act, focus, keeping, onKept, say }: ListProps) {
	const [editing, setEditing] = useState<{ deck: string; kind: Editing } | null>(null);
	const [confirmingNew, setConfirmingNew] = useState(false);
	const copies = useCopying();
	const addDeck = () => {
		setConfirmingNew(false);
		const id = randomId();
		act((s) => createDeck(s, defaultDeckName(today()), today(), id), `deck-${id}`);
	};
	const dropped = confirmingNew ? deckDroppedByNew(state) : undefined;
	const ordered = state.decks.slice().sort((a, b) => (a.updatedAt === b.updatedAt ? 0 : a.updatedAt > b.updatedAt ? -1 : 1));
	const empty = !state.decks.length;
	const newDeck = (
		<p class="actions">
			<Button
				kind="filled"
				icon={ADD}
				onClick={() => {
					if (!deckDroppedByNew(state)) return addDeck();
					setConfirmingNew(true);
					focus('confirm-new');
				}}
			>
				{L.newDeck}
			</Button>
		</p>
	);
	return (
		<>
			{empty ? null : <KeepingNote keeping={keeping} onKept={onKept} say={say} />}
			<DeckCopies copies={copies} offered={!empty} act={act} focus={focus} say={say} />
			{empty ? <p>{L.empty}</p> : null}
			{/* The button changes places, not the files: their open window must outlast the first deck, which another tab may store. */}
			{empty ? newDeck : null}
			<DeckFiles state={state} copied={copies.kind === 'writing'} act={act} say={say} />
			{empty ? null : newDeck}
			{dropped ? (
				<div class="confirm" role="group" aria-labelledby="confirm-new-text">
					<p id="confirm-new-text">{willDelete(dropped.name)}</p>
					<p class="button-row">
						<Button kind="filled" icon={ADD} id="confirm-new" onClick={addDeck}>
							{L.create}
						</Button>
						<Button kind="outlined" icon={CLOSE} onClick={() => setConfirmingNew(false)}>
							{L.cancel}
						</Button>
					</p>
				</div>
			) : null}
			{ordered.map((deck) => (
				<DeckItem
					key={deck.id}
					deck={deck}
					current={deck.id === state.current}
					editing={editing && editing.deck === deck.id ? editing.kind : null}
					setEditing={(kind) => setEditing(kind && { deck: deck.id, kind })}
					act={act}
					focus={focus}
				/>
			))}
		</>
	);
}

type ItemProps = {
	deck: Deck;
	current: boolean;
	editing: Editing | null;
	setEditing: (editing: Editing | null) => void;
	act: Act;
	focus: (id: string) => void;
};

function DeckItem({ deck, current, editing, setEditing, act, focus }: ItemProps) {
	const headingId = `deck-${deck.id}`;
	return (
		<article class="deck-item" aria-labelledby={headingId}>
			<DeckHead deck={deck} current={current} headingId={headingId} editing={editing} setEditing={setEditing} act={act} focus={focus}>
				<h2 id={headingId} tabIndex={-1}>
					<a href={deckHref(deck.id)}>{deck.name}</a>
					{current ? ' ' : null}
					{current ? <span class="current-mark">{L.current}</span> : null}
				</h2>
				<p class="meta">
					{`${cardCount(deck.cards.length)} · `}
					<Updated deck={deck} />
				</p>
			</DeckHead>
			<DeckProgress deck={deck} />
		</article>
	);
}
