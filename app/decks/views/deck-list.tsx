import { useState } from 'preact/hooks';

import { FIELD } from '../../../shared/controls';
import { type Deck, type Decks, defaultDeckName } from '../../../shared/decks/store';
import { CHECK_MARK, DOWNLOAD, TRASH, WRITE } from '../../../shared/icons';
import { deckHref } from '../../routes';
import { today } from '../../sentences/progress';
import { cardCount, confirmDelete, deckActions, DECK_LABELS as L, willDelete } from '../../labels';
import { ankiFile, ankiFileName, saveFile } from '../anki';
import { openCard } from '../cards';
import { sessions } from '../page';
import { createDeck, deckDroppedByNew, deleteDeck, randomId, renameDeck, setCurrent } from '../store';
import { type Action, ActionMenu } from '../../ui/action-menu';
import { Button } from '../../ui/button';
import type { Act } from './deck-cards';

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
				<Button
					kind="filled"
					onClick={() => {
						if (!deckDroppedByNew(state)) return addDeck();
						setConfirmingNew(true);
						focus('confirm-new');
					}}
				>
					{L.newDeck}
				</Button>
			</p>
			{dropped ? (
				<div class="confirm" role="group" aria-labelledby="confirm-new-text">
					<p id="confirm-new-text">{willDelete(dropped.name)}</p>
					<p class="button-row">
						<Button kind="filled" id="confirm-new" onClick={addDeck}>
							{L.create}
						</Button>
						<Button kind="outlined" onClick={() => setConfirmingNew(false)}>
							{L.cancel}
						</Button>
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
	const actions: Action[] = [
		...(current ? [] : [{ text: L.makeCurrent, icon: CHECK_MARK, onChoose: () => act((s) => setCurrent(s, deck.id), headingId) }]),
		{ text: L.rename, icon: WRITE, onChoose: () => edit('rename', `rename-${deck.id}`) },
		...(deck.cards.some(openCard) ? [{ text: L.export, icon: DOWNLOAD, onChoose: () => saveFile(ankiFileName(deck.name), ankiFile(deck.name, deck.cards)) }] : []),
		{ text: L.delete, icon: TRASH, onChoose: () => edit('delete', `delete-${deck.id}`) }
	];
	return (
		<article class="deck-item" aria-labelledby={headingId}>
			<div class="deck-head">
				<div>
					<h2 id={headingId} tabIndex={-1}>
						<a href={deckHref(deck.id)}>{deck.name}</a>
						{current ? ' ' : null}
						{current ? <span class="current-mark">{L.current}</span> : null}
					</h2>
					<p class="meta">{`${cardCount(deck.cards.length)} · ${L.updated} ${deck.updatedAt}`}</p>
				</div>
				<ActionMenu label={deckActions(deck.name)} actions={actions} />
			</div>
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
					<p class="button-row">
						<Button
							kind="filled"
							icon={TRASH}
							id={`delete-${deck.id}`}
							onClick={() => {
								setEditing(null);
								sessions.clear(deck.id);
								act((s) => deleteDeck(s, deck.id));
							}}
						>
							{L.delete}
						</Button>
						<Button kind="outlined" onClick={stopEditing}>
							{L.cancel}
						</Button>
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
			<input id={id} class={FIELD} type="text" value={name} autocomplete="off" onInput={(event) => setName(event.currentTarget.value)} />
			<div class="button-row">
				<Button kind="filled" type="submit">
					{L.save}
				</Button>
				<Button kind="outlined" onClick={onCancel}>
					{L.cancel}
				</Button>
			</div>
		</form>
	);
}
