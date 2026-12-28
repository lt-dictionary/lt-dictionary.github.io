import { useEffect, useRef, useState } from 'preact/hooks';

import { DECK_LABELS as L } from '../../labels';
import { acceptAdjective } from '../word-kinds';
import { loadIndex } from '../words';
import { ADD } from '../../../shared/icons';
import type { SearchRecord } from '../../../shared/search/match';
import { type SearchField, searchField } from '../../../shared/search-field';
import { Button } from '../../ui/button';
import { Icon } from '../../ui/icon';

/** The pronouns whose pages give forms by gender, with their base forms; aš, tu, mes and jūs do not agree with a noun. */
export const PRONOUNS = [
	{ entry: 'pronoun/jis', text: 'jìs' },
	{ entry: 'pronoun/kitas', text: 'kìtas' },
	{ entry: 'pronoun/kuris', text: 'kurìs' },
	{ entry: 'pronoun/pats', text: 'pàts' },
	{ entry: 'pronoun/sis', text: 'šìs' },
	{ entry: 'pronoun/tas', text: 'tàs' }
];

/** The six pronouns need no search: a list named `Įvardis`, whose choice adds the pronoun at once. */
export function PronounSelect({ id, onChoose }: { id: string; onChoose: (entry: string) => void }) {
	return (
		<span class="pronoun-select">
			<Icon icon={ADD} />
			<select
				id={id}
				class="add-pronoun"
				aria-label={L.pronoun}
				onChange={(event) => {
					const select = event.target as HTMLSelectElement;
					const entry = select.value;
					select.value = '';
					if (entry) onChoose(entry);
				}}
			>
				<option value="">{L.pronoun}</option>
				{PRONOUNS.map((pronoun) => (
					<option key={pronoun.entry} value={pronoun.entry} lang="lt">
						{pronoun.text}
					</option>
				))}
			</select>
		</span>
	);
}

type AddWordProps = { held: string[]; id: string; onChoose: (record: SearchRecord) => void };

/** The button `Būdvardis ar dalyvis`, which opens a search for adjectives and participles in its place. */
export function AddWord({ held, id, onChoose }: AddWordProps) {
	const [open, setOpen] = useState(false);
	const button = useRef<HTMLButtonElement>(null);
	const returning = useRef(false);
	const label = L.adjective;
	useEffect(() => {
		if (!open && returning.current) {
			returning.current = false;
			button.current?.focus();
		}
	}, [open]);
	if (!open)
		return (
			<Button kind="text" icon={ADD} class="add-word" id={id} innerRef={button} onClick={() => setOpen(true)}>
				{label}
			</Button>
		);
	return (
		<WordSearch
			label={label}
			id={id}
			accept={acceptAdjective(held)}
			autoFocus
			onChoose={(record) => {
				setOpen(false);
				onChoose(record);
			}}
			onClose={() => {
				returning.current = true;
				setOpen(false);
			}}
		/>
	);
}

type SearchProps = {
	label: string;
	id: string;
	accept: (record: SearchRecord) => boolean;
	onChoose: (record: SearchRecord) => void;
	/** With it the field closes on Escape and on its cross; without it they empty the field. */
	onClose?: () => void;
	autoFocus?: boolean;
	/** The field itself, for a page that keeps it after a choice. */
	fieldRef?: { current: SearchField | null };
};

export function WordSearch(props: SearchProps) {
	const place = useRef<HTMLDivElement>(null);
	// The field is built once, but the words it accepts and what a choice does change with the cards.
	const latest = useRef(props);
	latest.current = props;

	useEffect(() => {
		const { id, label, onClose, autoFocus, fieldRef } = props;
		const field = searchField({
			id,
			label,
			crossLabel: onClose ? L.closeSearch : L.clearSearch,
			messages: { none: L.searchNone, unavailable: L.searchUnavailable },
			load: loadIndex,
			accept: (record) => latest.current.accept(record),
			choice: { choose: (record) => latest.current.onChoose(record) },
			onClose: onClose && (() => latest.current.onClose!())
		});
		place.current!.appendChild(field.element);
		if (fieldRef) fieldRef.current = field;
		if (autoFocus) field.focus();
		return () => field.element.remove();
	}, []);

	return <div ref={place} class="word-search" />;
}
