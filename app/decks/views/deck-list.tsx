import { useState } from 'preact/hooks';

import { type Deck, type Decks, defaultDeckName } from '../../../shared/decks/store';
import { deckHref } from '../../routes';
import { today } from '../../sentences/progress';
import { cardCount, confirmDelete, DECK_LABELS as L, willDelete } from '../../labels';
import { ankiFile, ankiFileName, saveFile } from '../anki';
import { openCard } from '../cards';
import { sessions } from '../page';
import { createDeck, deckDroppedByNew, deleteDeck, randomId, renameDeck, setCurrent } from '../store';
import type { Act } from './deck-cards';
import { Icon } from './icon';

type Editing = { deck: string; kind: 'rename' | 'delete' };

type ListProps = { state: Decks; act: Act; focus: (id: string) => void };

export function DeckList({ state, act, focus }: ListProps) {
	const [editing, setEditing] = useState<Editing | null>(null);
	const [confirmingNew, setConfirmingNew] = useState(false);
	const addDeck = () => {
		setConfirmingNew(false);
		const id = randomId();
		act((s) => createDeck(s, defaultDeckName(today()), today(), id), `deck-${id}`);
	};
	const dropped = confirmingNew ? deckDroppedByNew(state) : undefined;
	const ordered = state.decks.slice().sort((a, b) => (a.updatedAt === b.updatedAt ? 0 : a.updatedAt > b.updatedAt ? -1 : 1));
	return (
		<>
			<p class="actions">
				<button
					type="button"
					onClick={() => {
						if (!deckDroppedByNew(state)) return addDeck();
						setConfirmingNew(true);
						focus('confirm-new');
					}}
				>
					{L.newDeck}
				</button>
			</p>
			{dropped ? (
				<div class="confirm" role="group" aria-labelledby="confirm-new-text">
					<p id="confirm-new-text">{willDelete(dropped.name)}</p>
					<p class="actions">
						<button type="button" id="confirm-new" onClick={addDeck}>
							{L.create}
						</button>{' '}
						<button type="button" onClick={() => setConfirmingNew(false)}>
							{L.cancel}
						</button>
					</p>
				</div>
			) : null}
			{state.decks.length ? null : <p>{L.empty}</p>}
			{ordered.map((deck) => (
				<DeckItem key={deck.id} deck={deck} current={deck.id === state.current} editing={editing && editing.deck === deck.id ? editing.kind : null} setEditing={setEditing} act={act} focus={focus} />
			))}
		</>
	);
}

type ItemProps = {
	deck: Deck;
	current: boolean;
	editing: Editing['kind'] | null;
	setEditing: (editing: Editing | null) => void;
	act: Act;
	focus: (id: string) => void;
};

function DeckItem({ deck, current, editing, setEditing, act, focus }: ItemProps) {
	const headingId = `deck-${deck.id}`;
	const edit = (kind: Editing['kind'], target: string) => {
		setEditing({ deck: deck.id, kind });
		focus(target);
	};
	const stopEditing = () => {
		setEditing(null);
		focus(headingId);
	};
	return (
		<article class="deck-item" aria-labelledby={headingId}>
			<h2 id={headingId} tabIndex={-1}>
				<a href={deckHref(deck.id)}>{deck.name}</a>
				{current ? ' ' : null}
				{current ? <span class="current-mark">{L.current}</span> : null}
			</h2>
			<p class="meta">{`${cardCount(deck.cards.length)} · ${L.updated} ${deck.updatedAt}`}</p>
			<p class="deck-buttons">
				{current ? null : (
					<button type="button" onClick={() => act((s) => setCurrent(s, deck.id), headingId)}>
						{L.makeCurrent}
					</button>
				)}
				<button type="button" onClick={() => edit('rename', `rename-${deck.id}`)}>
					{L.rename}
				</button>
				{deck.cards.some(openCard) ? (
					<button type="button" onClick={() => saveFile(ankiFileName(deck.name), ankiFile(deck.name, deck.cards))}>
						{L.export}
					</button>
				) : null}
				<button type="button" onClick={() => edit('delete', `delete-${deck.id}`)}>
					<Icon name="remove" />
					{L.delete}
				</button>
			</p>
			{editing === 'rename' ? (
				<RenameForm
					deck={deck}
					onSave={(name) => {
						setEditing(null);
						act((s) => renameDeck(s, deck.id, name), headingId);
					}}
					onCancel={stopEditing}
				/>
			) : editing === 'delete' ? (
				<div class="confirm" role="group" aria-labelledby={`delete-text-${deck.id}`}>
					<p id={`delete-text-${deck.id}`}>{confirmDelete(deck.name)}</p>
					<p class="actions">
						<button
							type="button"
							id={`delete-${deck.id}`}
							onClick={() => {
								setEditing(null);
								sessions.clear(deck.id);
								act((s) => deleteDeck(s, deck.id));
							}}
						>
							<Icon name="remove" />
							{L.delete}
						</button>{' '}
						<button type="button" onClick={stopEditing}>
							{L.cancel}
						</button>
					</p>
				</div>
			) : null}
		</article>
	);
}

function RenameForm({ deck, onSave, onCancel }: { deck: Deck; onSave: (name: string) => void; onCancel: () => void }) {
	const [name, setName] = useState(deck.name);
	const id = `rename-${deck.id}`;
	return (
		<form
			class="rename"
			onSubmit={(event) => {
				event.preventDefault();
				onSave(name);
			}}
		>
			<label for={id}>{L.newName}</label>
			<input id={id} type="text" value={name} autocomplete="off" onInput={(event) => setName(event.currentTarget.value)} />
			<button type="submit">{L.save}</button>{' '}
			<button type="button" onClick={onCancel}>
				{L.cancel}
			</button>
		</form>
	);
}
