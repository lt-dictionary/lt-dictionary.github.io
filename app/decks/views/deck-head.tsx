import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';

import { FIELD } from '../../../shared/controls';
import type { Deck } from '../../../shared/decks/store';
import { CHECK_MARK, CLOSE, DOWNLOAD, SAVE, TRASH, WRITE } from '../../../shared/icons';
import { confirmDelete, deckActions, DECK_LABELS as L } from '../../labels';
import { ankiFile, ankiFileName } from '../anki';
import { openCard } from '../cards';
import { csvFile, csvFileName } from '../csv';
import { saveFile } from '../files';
import { sessions } from '../page';
import { deleteDeck, deleteEmptyDeck, renameDeck, setCurrent } from '../store';
import { type Action, ActionMenu } from '../../ui/action-menu';
import { Button } from '../../ui/button';
import { type Act, DECK_HEADING } from './deck-cards';

/** What the menu opened under the deck. */
export type Editing = 'rename' | 'delete';

type Props = {
	deck: Deck;
	current: boolean;
	/** Takes the focus after a change that leaves the deck in place. */
	headingId: string;
	/** Held by the caller, since the deck list opens the form of one deck at a time. */
	editing: Editing | null;
	setEditing: (editing: Editing | null) => void;
	act: Act;
	focus: (id: string) => void;
	children: ComponentChildren;
};

/** What a page says of a deck, with the menu of the deck's actions beside it and the form an action opens below. */
export function DeckHead({ deck, current, headingId, editing, setEditing, act, focus, children }: Props) {
	const edit = (kind: Editing) => {
		setEditing(kind);
		focus(`${kind}-${deck.id}`);
	};
	const stopEditing = () => {
		setEditing(null);
		focus(headingId);
	};
	/** The deck's own heading goes with it, so the focus goes to that of the list. */
	const remove = (edit: typeof deleteDeck) => {
		setEditing(null);
		sessions.clear(deck.id);
		act((s) => edit(s, deck.id), DECK_HEADING);
	};
	const exports: Action[] = [
		{ text: L.export, icon: DOWNLOAD, onChoose: () => saveFile(ankiFileName(deck.name), ankiFile(deck.name, deck.cards)) },
		{ text: L.exportCsv, icon: DOWNLOAD, onChoose: () => saveFile(csvFileName(deck.name), csvFile(deck.cards), 'text/csv') }
	];
	const actions: Action[] = [
		...(current ? [] : [{ text: L.makeCurrent, icon: CHECK_MARK, onChoose: () => act((s) => setCurrent(s, deck.id), headingId) }]),
		{ text: L.rename, icon: WRITE, onChoose: () => edit('rename') },
		...(deck.cards.some(openCard) ? exports : []),
		{ text: L.delete, icon: TRASH, onChoose: () => (deck.cards.length ? edit('delete') : remove(deleteEmptyDeck)) }
	];
	return (
		<>
			<div class="deck-head">
				<div>{children}</div>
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
							kind="danger"
							icon={TRASH}
							id={`delete-${deck.id}`}
							onClick={() => remove(deleteDeck)}
						>
							{L.delete}
						</Button>
						<Button kind="outlined" icon={CLOSE} onClick={stopEditing}>
							{L.cancel}
						</Button>
					</p>
				</div>
			) : null}
		</>
	);
}

/** The date stays in one piece where the line breaks on a phone. */
export const Updated = ({ deck }: { deck: Deck }) => (
	<>
		{L.updated} <span class="date">{deck.updatedAt}</span>
	</>
);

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
				<Button kind="filled" icon={SAVE} type="submit">
					{L.save}
				</Button>
				<Button kind="outlined" icon={CLOSE} onClick={onCancel}>
					{L.cancel}
				</Button>
			</div>
		</form>
	);
}
