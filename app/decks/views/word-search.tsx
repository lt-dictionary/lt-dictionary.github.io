import { useEffect, useRef, useState } from 'preact/hooks';

import { DECK_LABELS as L } from '../../labels';
import { acceptAdjective, countText, type SearchRecord, suggest } from '../../search/match';
import { loadIndex } from '../words';
import { FIELD } from '../../../shared/controls';
import { ADD, CLOSE } from '../../../shared/icons';
import { Button } from '../../ui/button';
import { Icon } from '../../ui/icon';
import { IconButton } from '../../ui/icon-button';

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
			<Icon path={ADD} />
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
			held={held}
			label={label}
			id={id}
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

type SearchProps = { held: string[]; label: string; id: string; onChoose: (record: SearchRecord) => void; onClose: () => void };

/** A combobox as on the portal's home page: the field keeps the focus, the arrow keys move a highlight through the suggestions. */
function WordSearch({ held, label, id, onChoose, onClose }: SearchProps) {
	const [found, setFound] = useState<SearchRecord[]>([]);
	const [active, setActive] = useState(-1);
	const [status, setStatus] = useState('');
	const input = useRef<HTMLInputElement>(null);
	const typed = useRef(0);
	const listId = `${id}-list`;
	const optionId = (i: number) => `${id}-option-${i}`;

	useEffect(() => {
		input.current?.focus();
		loadIndex().catch(() => setStatus(L.searchUnavailable));
	}, []);

	const update = (query: string) => {
		const request = ++typed.current;
		if (!query.trim()) {
			setFound([]);
			setActive(-1);
			setStatus('');
			return;
		}
		loadIndex().then(
			(index) => {
				if (request !== typed.current) return;
				const next = suggest(index, query, acceptAdjective(held));
				setFound(next);
				setActive(-1);
				setStatus(next.length ? countText(next.length) : L.searchNone);
			},
			() => {
				if (request === typed.current) setStatus(L.searchUnavailable);
			}
		);
	};

	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			if (!found.length) return;
			event.preventDefault();
			// Past the last suggestion, or above the first, the highlight returns to the field itself.
			const next = active + (event.key === 'ArrowDown' ? 1 : -1);
			setActive(next >= found.length ? -1 : next < -1 ? found.length - 1 : next);
		} else if (event.key === 'Enter') {
			const chosen = found[active] ?? found[0];
			event.preventDefault();
			if (chosen) onChoose(chosen);
		} else if (event.key === 'Escape') {
			event.preventDefault();
			onClose();
		}
	};

	useEffect(() => {
		if (active >= 0) document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' });
	}, [active]);

	return (
		<span class="word-search">
			<input
				ref={input}
				id={id}
				class={FIELD}
				type="text"
				role="combobox"
				aria-label={label}
				aria-autocomplete="list"
				aria-controls={listId}
				aria-expanded={found.length ? 'true' : 'false'}
				aria-activedescendant={active >= 0 ? optionId(active) : undefined}
				autocomplete="off"
				autocapitalize="none"
				spellcheck={false}
				lang="lt"
				onInput={(event) => update((event.target as HTMLInputElement).value)}
				onKeyDown={onKeyDown}
			/>
			<IconButton icon={CLOSE} label={L.closeSearch} onClick={onClose} />
			<ul id={listId} role="listbox" aria-label={label} class="suggestions" hidden={!found.length}>
				{found.map((record, i) => (
					<li
						key={record.u}
						id={optionId(i)}
						role="option"
						aria-selected={i === active ? 'true' : 'false'}
						// The field keeps the focus, so a click chooses without a blur first.
						onMouseDown={(event) => event.preventDefault()}
						onClick={() => onChoose(record)}
					>
						<span lang="lt" class="word">
							{record.f}
						</span>{' '}
						<span class="pos">{L.partsOfSpeech[record.p] ?? record.p}</span>
					</li>
				))}
			</ul>
			{/* The number of suggestions is only announced; a message shows under the field without moving it. */}
			<span class={found.length ? 'search-status visually-hidden' : 'search-status'} role="status" aria-live="polite">
				{status}
			</span>
		</span>
	);
}
